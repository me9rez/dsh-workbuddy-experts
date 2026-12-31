/**
 * WorkBuddy public expert marketplace (expert_center.json) client, cache and
 * installer. Pure Node module (node:fs/promises + node:path + fetch only, no
 * dsh imports) so `scripts/verify.mjs` can exercise it offline with a fake
 * fetch implementation.
 *
 * Catalog download: ETag revalidation (`meta.json` + `catalog.json` in
 * `cacheDir`), 16MB response cap, timeout, explicit User-Agent; a network
 * failure falls back to the cached catalog.
 *
 * Installation: writes a self-contained package under
 * `<marketDir>/installed/<plugin>/` with a `.codebuddy-plugin/plugin.json`
 * (the CDN manifest when available, otherwise synthesized from the center
 * entry), the lead/member persona markdown files and any skill `SKILL.md`
 * that can be fetched; records live in `<marketDir>/installed.json`. The
 * existing catalog scanner (`loadCatalog`) then reads those packages like any
 * local root package.
 */
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { loadCatalog } from './catalog.js';
export const MARKET_ORIGIN = 'https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace';
export const MARKET_CATALOG_URL = `${MARKET_ORIGIN}/expert_center.json`;
export const MAX_CATALOG_BYTES = 16 * 1024 * 1024;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const USER_AGENT = 'dsh-workbuddy-experts (+https://github.com/me9rez/dsh-workbuddy-experts)';
const DEFAULT_TIMEOUT_MS = 30_000;
/** Error carrying an HTTP-ish status so routes can answer precisely. */
export class MarketError extends Error {
    status;
    code;
    constructor(message, status = 500, code = 'MARKET_ERROR') {
        super(message);
        this.name = 'MarketError';
        this.status = status;
        this.code = code;
    }
}
/** Resolve the default market dir under DSH home (`$DSH_HOME` or `~/.dsh`). */
export function defaultMarketDir(env = process.env) {
    const raw = env.DSH_HOME;
    const home = typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : join(homedir(), '.dsh');
    return join(home, 'workbuddy-experts', 'market');
}
/** Base URL that serves `plugins/...`, `avatars/...` and `/expert_center.json`. */
export function marketBaseUrl(catalogUrl = MARKET_CATALOG_URL) {
    try {
        const url = new URL(catalogUrl);
        url.pathname = url.pathname.replace(/[^/]*$/, '');
        url.search = '';
        url.hash = '';
        return url.href.replace(/\/+$/, '');
    }
    catch {
        return MARKET_ORIGIN;
    }
}
function pick(value) {
    if (value === undefined || value === null)
        return '';
    if (typeof value === 'string')
        return value;
    if (typeof value === 'object') {
        const o = value;
        if (typeof o.zh === 'string' && o.zh.length > 0)
            return o.zh;
        if (typeof o.en === 'string' && o.en.length > 0)
            return o.en;
    }
    return '';
}
function stringList(value) {
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.length > 0) : [];
}
function toAbsoluteUrl(baseUrl, value) {
    if (typeof value !== 'string' || value.trim().length === 0)
        return '';
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed))
        return trimmed;
    return `${baseUrl.replace(/\/+$/, '')}/${trimmed.replace(/^\/+/, '')}`;
}
function safeAgentFile(raw) {
    if (typeof raw !== 'string')
        return null;
    const trimmed = raw.trim();
    return /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(trimmed) ? trimmed : null;
}
/** Validate a single path segment (plugin dir name). */
export function validatePluginName(raw) {
    const name = String(raw ?? '').trim();
    if (name.length === 0 || name.length > 128 || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) {
        throw new MarketError(`非法插件名 "${String(raw ?? '')}"`, 400, 'BAD_PLUGIN_NAME');
    }
    return name;
}
/**
 * Turn a center `promptFile` (`/plugins/<plugin>/agents/x.md`, or an absolute
 * URL with that pathname) into a package-relative path. Returns null for any
 * traversal, backslash, drive/colon, empty segment or plugin mismatch.
 */
export function packageRelPath(promptFile, plugin) {
    if (typeof promptFile !== 'string')
        return null;
    let path = promptFile.trim();
    if (path.length === 0)
        return null;
    if (/^https?:\/\//i.test(path)) {
        try {
            path = new URL(path).pathname;
        }
        catch {
            return null;
        }
    }
    if (path.includes('\\') || path.includes('\0') || path.includes(':'))
        return null;
    const prefix = `/plugins/${plugin}/`;
    if (!path.startsWith(prefix))
        return null;
    const rel = path.slice(prefix.length);
    if (rel.length === 0)
        return null;
    const parts = rel.split('/');
    for (const part of parts) {
        if (part.length === 0 || part === '.' || part === '..')
            return null;
    }
    return parts.join('/');
}
/** Resolve `rel` under `pkgRoot`, refusing any escape from the package dir. */
export function resolvePackagePath(pkgRoot, rel) {
    const absRoot = resolve(pkgRoot);
    const abs = resolve(absRoot, rel);
    if (abs !== absRoot && !abs.startsWith(absRoot + sep)) {
        throw new MarketError(`非法安装路径 "${rel}"`, 400, 'BAD_PATH');
    }
    return abs;
}
/** Normalize a `./skills/<name>`-style relative dir; null when unsafe. */
function safeRelativeDir(raw) {
    let value = raw.trim();
    if (value.length === 0)
        return null;
    if (value.includes('\\') || value.includes('\0') || value.includes(':'))
        return null;
    if (value.startsWith('./'))
        value = value.slice(2);
    if (value.startsWith('/'))
        return null;
    const parts = value.split('/');
    for (const part of parts) {
        if (part.length === 0 || part === '.' || part === '..')
            return null;
    }
    return parts.join('/');
}
function defaultPromptFile(plugin, agentFile) {
    return `/plugins/${plugin}/agents/${agentFile}.md`;
}
function leadAgentFileName(rawAgentName, promptFile, plugin) {
    const fromPrompt = packageRelPath(promptFile, plugin);
    if (fromPrompt !== null) {
        const base = fromPrompt.split('/').pop() ?? '';
        if (base.toLowerCase().endsWith('.md'))
            return base.slice(0, -3);
    }
    return safeAgentFile(typeof rawAgentName === 'string' ? rawAgentName : undefined) ?? plugin;
}
/** Map the raw `expert_center.json` payload to the market display model. */
export function mapCenterCatalog(raw, baseUrl) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new MarketError('专家目录格式无效（不是 JSON 对象）', 502, 'BAD_CATALOG');
    }
    const root = raw;
    if (!Array.isArray(root.experts)) {
        throw new MarketError('专家目录格式无效（缺少 experts 数组）', 502, 'BAD_CATALOG');
    }
    const categories = [];
    const categoryNameById = new Map();
    for (const item of Array.isArray(root.categories) ? root.categories : []) {
        if (item === null || typeof item !== 'object')
            continue;
        const c = item;
        const id = typeof c.id === 'string' ? c.id : '';
        if (id.length === 0)
            continue;
        const name = pick(c.name) || id;
        categories.push({ id, name, description: pick(c.description) });
        categoryNameById.set(id, name);
    }
    const entries = [];
    const seen = new Set();
    for (const item of root.experts) {
        if (item === null || typeof item !== 'object' || Array.isArray(item))
            continue;
        const e = item;
        const rawPlugin = typeof e.plugin === 'string' && e.plugin.trim().length > 0 ? e.plugin.trim() : '';
        const id = typeof e.id === 'string' && e.id.trim().length > 0
            ? e.id.trim()
            : rawPlugin;
        if (id.length === 0 || seen.has(id))
            continue;
        const plugin = rawPlugin.length > 0 ? rawPlugin : id;
        const kind = e.expertType === 'team' ? 'team' : 'agent';
        const agentNameRaw = typeof e.agentName === 'string' ? e.agentName.trim() : '';
        const agentName = agentNameRaw.length > 0 ? agentNameRaw : plugin;
        const rawPrompt = typeof e.promptFile === 'string' ? e.promptFile.trim() : '';
        const promptFile = rawPrompt.length > 0
            ? rawPrompt
            : defaultPromptFile(plugin, safeAgentFile(agentName) ?? safeAgentFile(plugin) ?? plugin);
        let members = [];
        if (kind === 'team') {
            const rawMembers = Array.isArray(e.members) ? e.members : [];
            for (const m of rawMembers) {
                if (m === null || typeof m !== 'object' || Array.isArray(m))
                    continue;
                const rm = m;
                const memberId = typeof rm.id === 'string' && rm.id.trim().length > 0 ? rm.id.trim() : '';
                if (memberId.length === 0)
                    continue;
                const memberPrompt = typeof rm.promptFile === 'string' && rm.promptFile.trim().length > 0
                    ? rm.promptFile.trim()
                    : defaultPromptFile(plugin, safeAgentFile(memberId) ?? memberId);
                members.push({
                    id: memberId,
                    name: pick(rm.displayName) || pick(rm.name) || memberId,
                    profession: pick(rm.profession) || pick(rm.duty),
                    role: rm.role === 'lead' ? 'lead' : 'member',
                    avatar: toAbsoluteUrl(baseUrl, rm.avatar) || undefined,
                    promptFile: memberPrompt,
                });
            }
            if (members.length === 0) {
                const leadId = safeAgentFile(agentName) ?? plugin;
                members = [{
                        id: leadId,
                        name: pick(e.displayName) || id,
                        profession: pick(e.profession),
                        role: 'lead',
                        avatar: toAbsoluteUrl(baseUrl, e.avatar) || undefined,
                        promptFile,
                    }];
            }
            if (!members.some((m) => m.role === 'lead')) {
                const lead = members.find((m) => m.id === agentName) ?? members[0];
                if (lead !== undefined)
                    lead.role = 'lead';
            }
        }
        const lead = members.find((m) => m.role === 'lead');
        const categoryId = typeof e.categoryId === 'string' ? e.categoryId : '';
        entries.push({
            id,
            plugin,
            kind,
            agentName: kind === 'team' ? (lead?.id ?? agentName) : leadAgentFileName(agentName, promptFile, plugin),
            name: pick(e.displayName) || id,
            profession: pick(e.profession),
            description: pick(e.description),
            tags: (Array.isArray(e.tags) ? e.tags : []).map(pick).filter((t) => t.length > 0),
            categoryId,
            categoryName: categoryNameById.get(categoryId) ?? '',
            avatar: toAbsoluteUrl(baseUrl, e.avatar),
            members: kind === 'team' ? members : [],
            memberCount: kind === 'team' ? members.filter((m) => m.role !== 'lead').length : 0,
            leadName: kind === 'team' ? (lead?.name ?? null) : null,
            defaultInitPrompt: pick(e.defaultInitPrompt) || undefined,
            quickPrompts: (Array.isArray(e.quickPrompts) ? e.quickPrompts : []).map(pick).filter((t) => t.length > 0),
            promptFile,
        });
        seen.add(id);
    }
    return { entries, categories };
}
async function writeFileAtomic(file, data) {
    await mkdir(dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
    try {
        await writeFile(tmp, data);
        await rename(tmp, file);
    }
    catch (error) {
        await rm(tmp, { force: true }).catch(() => { });
        throw error;
    }
}
function jsonErrorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
async function readDiskCache(cacheDir, catalogUrlHint) {
    let rawText;
    let meta;
    try {
        rawText = await readFile(join(cacheDir, 'catalog.json'), 'utf8');
        const metaText = await readFile(join(cacheDir, 'meta.json'), 'utf8');
        const parsed = JSON.parse(metaText);
        meta = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    }
    catch {
        return null;
    }
    const url = catalogUrlHint ?? (typeof meta.url === 'string' && meta.url.length > 0 ? meta.url : MARKET_CATALOG_URL);
    if (catalogUrlHint !== undefined && typeof meta.url === 'string' && meta.url.length > 0 && meta.url !== catalogUrlHint) {
        // Cache belongs to a different market URL; ignore it.
        return null;
    }
    let raw;
    try {
        raw = JSON.parse(rawText);
    }
    catch {
        return null;
    }
    try {
        const mapped = mapCenterCatalog(raw, marketBaseUrl(url));
        return {
            meta,
            catalog: {
                ...mapped,
                fetchedAt: typeof meta.fetchedAt === 'number' ? meta.fetchedAt : 0,
                etag: typeof meta.etag === 'string' ? meta.etag : '',
                source: 'cache',
            },
        };
    }
    catch {
        return null;
    }
}
/** Read the cached catalog from disk without any network access; null when absent/corrupt. */
export async function readCachedCatalog(cacheDir, catalogUrl) {
    const disk = await readDiskCache(cacheDir, catalogUrl);
    return disk === null ? null : disk.catalog;
}
async function readLimited(res, url, maxBytes) {
    const lengthHeader = res.headers.get('content-length');
    if (lengthHeader !== null) {
        const expected = Number(lengthHeader);
        if (Number.isFinite(expected) && expected > maxBytes) {
            throw new MarketError(`响应超过上限 ${Math.round(maxBytes / 1024 / 1024)}MB：${url}`, 502, 'TOO_LARGE');
        }
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > maxBytes) {
        throw new MarketError(`响应超过上限 ${Math.round(maxBytes / 1024 / 1024)}MB：${url}`, 502, 'TOO_LARGE');
    }
    return buffer;
}
/**
 * Fetch `expert_center.json` with ETag revalidation. On 304 or a network
 * failure the on-disk cache is reused; without a cache a failure throws.
 */
export async function fetchExpertCatalog(options) {
    const url = options.url ?? MARKET_CATALOG_URL;
    const cacheDir = options.cacheDir;
    const doFetch = options.fetchImpl ?? ((input, init) => fetch(input, init));
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const baseUrl = marketBaseUrl(url);
    const disk = await readDiskCache(cacheDir, url);
    const diskCatalog = disk?.catalog ?? null;
    const diskEtag = disk !== null && typeof disk.meta.etag === 'string' ? disk.meta.etag : '';
    let res;
    try {
        res = await doFetch(url, {
            headers: {
                'user-agent': USER_AGENT,
                accept: 'application/json',
                ...(diskCatalog !== null && diskEtag.length > 0 ? { 'if-none-match': diskEtag } : {}),
            },
            redirect: 'follow',
            signal: AbortSignal.timeout(timeoutMs),
        });
    }
    catch (error) {
        if (diskCatalog !== null) {
            return { ...diskCatalog, source: 'cache', warning: `网络请求失败，已使用本地缓存：${jsonErrorMessage(error)}` };
        }
        throw new MarketError(`专家目录下载失败：${jsonErrorMessage(error)}`, 502, 'NETWORK');
    }
    if (res.status === 304 && diskCatalog !== null) {
        const fetchedAt = Date.now();
        const etag = res.headers.get('etag') ?? diskEtag;
        await writeFileAtomic(join(cacheDir, 'meta.json'), JSON.stringify({ etag, fetchedAt, url })).catch(() => { });
        return { ...diskCatalog, fetchedAt, etag, source: 'not-modified' };
    }
    if (!res.ok) {
        if (diskCatalog !== null) {
            return { ...diskCatalog, source: 'cache', warning: `专家目录下载失败（HTTP ${res.status}），已使用本地缓存` };
        }
        throw new MarketError(`专家目录下载失败：HTTP ${res.status}`, 502, 'HTTP_STATUS');
    }
    let buffer;
    try {
        buffer = await readLimited(res, url, MAX_CATALOG_BYTES);
    }
    catch (error) {
        if (error instanceof MarketError && diskCatalog !== null) {
            return { ...diskCatalog, source: 'cache', warning: error.message };
        }
        if (error instanceof MarketError)
            throw error;
        throw new MarketError(`专家目录读取失败：${jsonErrorMessage(error)}`, 502, 'NETWORK');
    }
    let raw;
    try {
        raw = JSON.parse(buffer.toString('utf8'));
    }
    catch {
        if (diskCatalog !== null)
            return { ...diskCatalog, source: 'cache', warning: '专家目录 JSON 解析失败，已使用本地缓存' };
        throw new MarketError('专家目录 JSON 解析失败', 502, 'BAD_CATALOG');
    }
    let mapped;
    try {
        mapped = mapCenterCatalog(raw, baseUrl);
    }
    catch (error) {
        if (diskCatalog !== null)
            return { ...diskCatalog, source: 'cache', warning: jsonErrorMessage(error) };
        throw error;
    }
    const fetchedAt = Date.now();
    const etag = res.headers.get('etag') ?? '';
    await writeFileAtomic(join(cacheDir, 'catalog.json'), buffer);
    await writeFileAtomic(join(cacheDir, 'meta.json'), JSON.stringify({ etag, fetchedAt, url }));
    return { ...mapped, fetchedAt, etag, source: 'network' };
}
export async function readInstalledRecords(marketDir) {
    try {
        const text = await readFile(join(marketDir, 'installed.json'), 'utf8');
        const parsed = JSON.parse(text);
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed;
        }
    }
    catch {
        // Missing or corrupt record file is treated as nothing installed.
    }
    return {};
}
/** Scan the installed market packages with the existing catalog scanner. */
export async function loadInstalledCatalog(marketDir) {
    return loadCatalog(join(marketDir, 'installed'));
}
async function fetchMarketFile(url, fetchImpl, timeoutMs, maxBytes, allowMissing) {
    let res;
    try {
        res = await fetchImpl(url, {
            headers: { 'user-agent': USER_AGENT },
            redirect: 'follow',
            signal: AbortSignal.timeout(timeoutMs),
        });
    }
    catch (error) {
        if (allowMissing)
            return { status: 0, buffer: null };
        throw new MarketError(`下载失败：${url}（${jsonErrorMessage(error)}）`, 502, 'NETWORK');
    }
    if (!res.ok) {
        if (allowMissing || res.status === 404)
            return { status: res.status, buffer: null };
        throw new MarketError(`下载失败：${url}（HTTP ${res.status}）`, 502, 'DOWNLOAD_FAILED');
    }
    let buffer;
    try {
        buffer = await readLimited(res, url, maxBytes);
    }
    catch (error) {
        if (allowMissing)
            return { status: res.status, buffer: null };
        if (error instanceof MarketError)
            throw error;
        throw new MarketError(`下载失败：${url}（${jsonErrorMessage(error)}）`, 502, 'NETWORK');
    }
    return { status: res.status, buffer };
}
async function fetchJsonOrNull(url, fetchImpl, timeoutMs) {
    let res;
    try {
        res = await fetchImpl(url, {
            headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
            redirect: 'follow',
            signal: AbortSignal.timeout(timeoutMs),
        });
    }
    catch (error) {
        throw new MarketError(`下载失败：${url}（${jsonErrorMessage(error)}）`, 502, 'NETWORK');
    }
    if (res.status === 404)
        return { json: null, warning: 'plugin.json 不存在（HTTP 404），已根据目录条目合成' };
    if (!res.ok)
        throw new MarketError(`下载失败：${url}（HTTP ${res.status}）`, 502, 'DOWNLOAD_FAILED');
    let buffer;
    try {
        buffer = await readLimited(res, url, MAX_FILE_BYTES);
    }
    catch (error) {
        if (error instanceof MarketError)
            throw error;
        throw new MarketError(`下载失败：${url}（${jsonErrorMessage(error)}）`, 502, 'NETWORK');
    }
    try {
        const parsed = JSON.parse(buffer.toString('utf8'));
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
            return { json: null, warning: 'plugin.json 格式无效，已根据目录条目合成' };
        }
        return { json: parsed };
    }
    catch {
        return { json: null, warning: 'plugin.json JSON 解析失败，已根据目录条目合成' };
    }
}
function synthesizeManifest(entry, plugin, real, personas, lead) {
    const base = real ?? {};
    const agents = personas.map((p) => `./${p.rel}`);
    const manifest = {
        ...base,
        name: plugin,
        expertType: entry.kind,
        displayName: base.displayName ?? { zh: entry.name },
        profession: base.profession ?? { zh: entry.profession },
        description: base.description ?? entry.description,
        displayDescription: base.displayDescription ?? { zh: entry.description },
        agents,
    };
    if (entry.defaultInitPrompt !== undefined)
        manifest.defaultInitPrompt = base.defaultInitPrompt ?? { zh: entry.defaultInitPrompt };
    if (entry.categoryId.length > 0)
        manifest.categoryId = base.categoryId ?? entry.categoryId;
    if (entry.kind === 'team') {
        const leadId = lead?.id ?? entry.agentName;
        manifest.agentName = leadId;
        manifest.teamInfo = {
            leadAgent: leadId,
            memberAgents: entry.members.filter((m) => m.role !== 'lead' && m.id !== leadId).map((m) => m.id),
        };
        manifest.members = entry.members.map((m) => ({
            id: m.id,
            name: { zh: m.name },
            displayName: { zh: m.name },
            profession: { zh: m.profession },
            role: m.role,
        }));
    }
    else {
        manifest.agentName = entry.agentName;
    }
    return manifest;
}
/**
 * Install one marketplace entry into `<marketDir>/installed/<plugin>/` and
 * record it in `installed.json`. Required persona downloads fail the whole
 * install (no partial package, no synthetic persona); a missing plugin.json
 * is synthesized from the center entry.
 */
export async function installExpert(options) {
    const id = String(options.id ?? '').trim();
    if (id.length === 0)
        throw new MarketError('缺少专家 id', 400, 'BAD_REQUEST');
    const marketDir = options.marketDir;
    const cacheDir = join(marketDir, 'cache');
    const catalogUrl = options.catalogUrl ?? MARKET_CATALOG_URL;
    const doFetch = options.fetchImpl ?? ((input, init) => fetch(input, init));
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const baseUrl = marketBaseUrl(catalogUrl);
    let catalog = options.catalog;
    if (catalog === undefined) {
        catalog = (await readCachedCatalog(cacheDir, catalogUrl)) ?? await fetchExpertCatalog({ cacheDir, url: catalogUrl, fetchImpl: doFetch, timeoutMs });
    }
    const entry = catalog.entries.find((candidate) => candidate.id === id);
    if (entry === undefined)
        throw new MarketError(`专家目录中不存在 id "${id}"`, 404, 'NOT_FOUND');
    const plugin = validatePluginName(entry.plugin);
    const warnings = [];
    const installedRoot = join(marketDir, 'installed');
    const targetDir = join(installedRoot, plugin);
    const tmpDir = join(installedRoot, `.tmp-${plugin}-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    // 1. Manifest (404/invalid -> synthesize from the center entry).
    const manifestUrl = `${baseUrl}/plugins/${encodeURIComponent(plugin)}/.codebuddy-plugin/plugin.json`;
    const manifestFetch = await fetchJsonOrNull(manifestUrl, doFetch, timeoutMs);
    if (manifestFetch.warning !== undefined)
        warnings.push(manifestFetch.warning);
    const realManifest = manifestFetch.json;
    const jobs = [];
    const addPersona = (member, rawPrompt, fallbackId, isLead) => {
        const safeFallback = safeAgentFile(fallbackId) ?? safeAgentFile(plugin) ?? 'agent';
        const fallbackUrl = defaultPromptFile(plugin, safeFallback);
        const raw = typeof rawPrompt === 'string' && rawPrompt.trim().length > 0 ? rawPrompt.trim() : fallbackUrl;
        let rel = packageRelPath(raw, plugin);
        let url = raw;
        if (rel === null) {
            const safeRel = packageRelPath(fallbackUrl, plugin);
            if (safeRel === null)
                throw new MarketError(`专家 "${id}" 的人设路径非法`, 400, 'BAD_PATH');
            warnings.push(`人设路径不符合 /plugins/${plugin}/ 约定，回退为 ${fallbackUrl}`);
            rel = safeRel;
            url = fallbackUrl;
        }
        url = /^https?:\/\//i.test(url) ? url : `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
        const existing = jobs.find((job) => job.rel === rel);
        if (existing !== undefined) {
            if (isLead)
                existing.lead = true;
            if (member !== undefined && existing.member === undefined)
                existing.member = member;
            return;
        }
        jobs.push({ rel, url, member, lead: isLead });
    };
    if (entry.kind === 'team') {
        const members = entry.members;
        const lead = members.find((m) => m.role === 'lead') ?? members[0];
        if (lead === undefined)
            throw new MarketError(`专家团 "${id}" 没有成员信息`, 400, 'BAD_ENTRY');
        for (const member of members) {
            // The center entry's promptFile is authoritative for the lead persona.
            const prompt = member === lead && entry.promptFile.length > 0 ? entry.promptFile : member.promptFile;
            addPersona(member, prompt, member.id, member === lead);
        }
    }
    else {
        addPersona(undefined, entry.promptFile, entry.agentName || plugin, true);
    }
    try {
        await mkdir(tmpDir, { recursive: true });
        const personaFiles = [];
        for (const job of jobs) {
            const downloaded = await fetchMarketFile(job.url, doFetch, timeoutMs, MAX_FILE_BYTES, false);
            if (downloaded.buffer === null) {
                throw new MarketError(`下载人设失败：${job.url}（HTTP ${downloaded.status}）`, 502, 'DOWNLOAD_FAILED');
            }
            const dest = resolvePackagePath(tmpDir, job.rel);
            await mkdir(dirname(dest), { recursive: true });
            await writeFile(dest, downloaded.buffer);
            personaFiles.push(job.rel);
        }
        // 3. Optional avatar from the manifest's relative path (local catalog reads
        // it as an absolute file path, so a missing file is dropped rather than left dangling).
        let avatarRel = null;
        if (realManifest !== null && typeof realManifest.avatar === 'string') {
            const candidate = safeRelativeDir(realManifest.avatar);
            if (candidate !== null && !candidate.startsWith('.codebuddy-plugin'))
                avatarRel = candidate;
        }
        if (avatarRel !== null) {
            const avatarUrl = `${baseUrl}/plugins/${encodeURIComponent(plugin)}/${avatarRel.split('/').map(encodeURIComponent).join('/')}`;
            const avatarFetch = await fetchMarketFile(avatarUrl, doFetch, timeoutMs, MAX_FILE_BYTES, true);
            if (avatarFetch.buffer !== null) {
                const dest = resolvePackagePath(tmpDir, avatarRel);
                await mkdir(dirname(dest), { recursive: true });
                await writeFile(dest, avatarFetch.buffer);
            }
            else {
                warnings.push(`头像 ${avatarRel} 未找到（HTTP ${avatarFetch.status || 'error'}），已忽略`);
                avatarRel = null;
            }
        }
        // 4. Normalized manifest guaranteeing catalog compatibility with the files on disk.
        const leadMember = entry.members.find((m) => m.role === 'lead') ?? entry.members[0];
        const manifest = synthesizeManifest(entry, plugin, realManifest, jobs.map((job) => ({ rel: job.rel, member: job.member })), leadMember);
        if (avatarRel === null)
            delete manifest.avatar;
        else
            manifest.avatar = avatarRel;
        await writeFileAtomic(resolvePackagePath(tmpDir, '.codebuddy-plugin/plugin.json'), JSON.stringify(manifest, null, 2));
        // 5. Fetchable skills (SKILL.md only; the CDN has no directory listing).
        const skills = [];
        const rawSkills = stringList(manifest.skills);
        for (const rawSkill of rawSkills) {
            const relDir = safeRelativeDir(rawSkill);
            if (relDir === null) {
                warnings.push(`跳过非法技能目录 "${rawSkill}"`);
                continue;
            }
            if (relDir.startsWith('.codebuddy-plugin') || relDir === 'agents') {
                warnings.push(`跳过非法技能目录 "${rawSkill}"`);
                continue;
            }
            const skillRel = `${relDir}/SKILL.md`;
            const skillUrl = `${baseUrl}/plugins/${encodeURIComponent(plugin)}/${relDir.split('/').map(encodeURIComponent).join('/')}/SKILL.md`;
            const skillFetch = await fetchMarketFile(skillUrl, doFetch, timeoutMs, MAX_FILE_BYTES, true);
            if (skillFetch.buffer === null) {
                warnings.push(`技能 ${relDir} 未找到 SKILL.md（HTTP ${skillFetch.status || 'error'}），已跳过`);
                continue;
            }
            const dest = resolvePackagePath(tmpDir, skillRel);
            await mkdir(dirname(dest), { recursive: true });
            await writeFile(dest, skillFetch.buffer);
            skills.push(relDir);
        }
        // 6. Swap the package dir into place and record the install.
        await mkdir(installedRoot, { recursive: true });
        await rm(targetDir, { recursive: true, force: true });
        await rename(tmpDir, targetDir);
        const installedAt = new Date().toISOString();
        const record = {
            id: entry.id,
            plugin,
            kind: entry.kind,
            name: entry.name,
            installedAt,
            personaFiles,
            skills,
            warnings,
        };
        const records = await readInstalledRecords(marketDir);
        records[entry.id] = record;
        await writeFileAtomic(join(marketDir, 'installed.json'), JSON.stringify(records, null, 2));
        return { ...record, ok: true, packageRoot: targetDir };
    }
    catch (error) {
        await rm(tmpDir, { recursive: true, force: true }).catch(() => { });
        if (error instanceof MarketError)
            throw error;
        throw new MarketError(`安装失败：${jsonErrorMessage(error)}`, 500, 'INSTALL_FAILED');
    }
}
/** Remove an installed market package and its record. */
export async function uninstallExpert(options) {
    const id = String(options.id ?? '').trim();
    if (id.length === 0)
        throw new MarketError('缺少专家 id', 400, 'BAD_REQUEST');
    const records = await readInstalledRecords(options.marketDir);
    const record = records[id];
    if (record === undefined)
        throw new MarketError(`专家 "${id}" 未安装`, 404, 'NOT_INSTALLED');
    const plugin = validatePluginName(record.plugin);
    const packageRoot = resolvePackagePath(join(options.marketDir, 'installed'), plugin);
    await rm(packageRoot, { recursive: true, force: true });
    delete records[id];
    await writeFileAtomic(join(options.marketDir, 'installed.json'), JSON.stringify(records, null, 2));
    return { ok: true, id, plugin, packageRoot };
}
/** Filter market entries by the `/market/catalog` query parameters. */
export function filterMarketEntries(entries, query) {
    const q = (query.q ?? '').trim().toLowerCase();
    const category = (query.category ?? '').trim();
    const kind = (query.kind ?? '').trim();
    return entries.filter((entry) => {
        if (kind === 'agent' || kind === 'team') {
            if (entry.kind !== kind)
                return false;
        }
        if (category.length > 0 && entry.categoryId !== category)
            return false;
        if (query.installed === true && entry.installed !== true)
            return false;
        if (q.length > 0) {
            const haystack = [entry.id, entry.plugin, entry.name, entry.profession, entry.description, ...entry.tags]
                .join('\n')
                .toLowerCase();
            if (!haystack.includes(q))
                return false;
        }
        return true;
    });
}
