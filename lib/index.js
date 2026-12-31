/**
 * dsh-workbuddy-experts host plugin.
 *
 * Reuses the WorkBuddy experts marketplace (`expertType: "agent"` and
 * `expertType: "team"` packages) in DeepSeek Harness. In the web GUI each
 * session gets an "expert/team" picker next to the composer; choosing a single
 * expert injects that expert's persona into the session's system prompt
 * (merge mode — no `complete`, dsh tooling intact), and choosing a team injects
 * the team lead's persona plus a DSH dispatch bridge (member table + subagent
 * rules) while exposing the team's skill dirs. Selections are persisted per
 * session and re-applied automatically when the agent is created/resumed, so
 * the choice survives refresh and full restarts.
 */
import z from '@deepseek-ai/schemastery';
import { SessionId } from '@deepseek-ai/dsh-session/types';
import { join, resolve } from 'node:path';
import { loadCatalog, teamPersonaText, } from './catalog.js';
import { MARKET_CATALOG_URL, MarketError, defaultMarketDir, fetchExpertCatalog, readCachedCatalog, filterMarketEntries, installExpert, uninstallExpert, readInstalledRecords, loadInstalledCatalog, } from './market.js';
import { SelectionStore, resolvePath, appendLogFile, decodeSelection, defaultStateFile, defaultLogFile, ensureParentDir, migrateLegacyState, LEGACY_STATE_FILE, } from './state.js';
import { createExpertSkillProvider, sessionIdOf } from './expert-provider.js';
/** Plugin identity / entry points. */
export const name = 'workbuddy-experts';
export const inject = ['agents', 'systemPrompt', 'skills'];
export const Config = z.object({
    root: z.string().default('~/.workbuddy/plugins/marketplaces/experts/plugins'),
    stateFile: z.string().default(defaultStateFile()),
    logFile: z.string().default(defaultLogFile()),
    maxPersonaBytes: z.natural().default(65536),
    personaOrder: z.natural().default(0),
    marketUrl: z.string().default(MARKET_CATALOG_URL),
    marketDir: z.string().default(''),
});
/** Web-server service key candidates, newest first. */
const WEB_SERVER_KEYS = ['webServer', 'httpServer'];
const PLUGIN_BASE = '/plugins/dsh-workbuddy-experts';
/** Small JSON body reader for the POST endpoint. */
function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', (c) => { chunks.push(c); });
        req.on('end', () => {
            try {
                const text = Buffer.concat(chunks).toString('utf8').trim();
                resolve(text.length === 0 ? {} : JSON.parse(text));
            }
            catch (error) {
                reject(error);
            }
        });
        req.on('error', reject);
    });
}
function json(res, code, body) {
    const text = JSON.stringify(body);
    res.writeHead(code, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
    });
    res.end(text);
}
function personaLabels(entry) {
    return {
        displayName: entry.name,
        profession: entry.profession,
        description: entry.description,
    };
}
/**
 * Parse `/select` body. Accepted forms:
 *   - `{ kind: 'team', id }`, `{ kind: 'expert', id }`
 *   - `{ teamId }`, `{ expertId }` (legacy expert form)
 *   - a null `expertId`/`teamId`/`kind`/`id` clears the selection
 */
function parseSelectBody(body) {
    const kind = body.kind;
    const id = typeof body.id === 'string' && body.id.length > 0 ? body.id : null;
    const expertId = typeof body.expertId === 'string' && body.expertId.length > 0 ? body.expertId : null;
    const teamId = typeof body.teamId === 'string' && body.teamId.length > 0 ? body.teamId : null;
    if (body.expertId !== undefined && body.expertId !== null && typeof body.expertId !== 'string') {
        return { ok: false, error: 'expertId must be a string or null' };
    }
    if (body.teamId !== undefined && body.teamId !== null && typeof body.teamId !== 'string') {
        return { ok: false, error: 'teamId must be a string or null' };
    }
    if (body.id !== undefined && body.id !== null && typeof body.id !== 'string') {
        return { ok: false, error: 'id must be a string or null' };
    }
    if (kind === 'team') {
        const value = id ?? teamId;
        if (value === null)
            return { ok: false, error: 'missing team id' };
        return { ok: true, selection: { kind: 'team', id: value } };
    }
    if (kind === 'expert') {
        const value = id ?? expertId;
        if (value === null)
            return { ok: false, error: 'missing expert id' };
        return { ok: true, selection: { kind: 'expert', id: value } };
    }
    if (kind !== undefined && kind !== null) {
        return { ok: false, error: 'kind must be "expert", "team", or null' };
    }
    if (teamId !== null)
        return { ok: true, selection: { kind: 'team', id: teamId } };
    if (expertId !== null)
        return { ok: true, selection: { kind: 'expert', id: expertId } };
    // Legacy clear (`expertId: null` / omitted) or explicit null fields.
    return { ok: true, selection: null };
}
export function apply(ctx, config) {
    const root = resolvePath(config.root, '~/.workbuddy/plugins/marketplaces/experts/plugins');
    const defaultStatePath = defaultStateFile();
    const stateFile = resolvePath(config.stateFile, defaultStatePath);
    const logFile = resolvePath(config.logFile, defaultLogFile());
    const maxBytes = config.maxPersonaBytes ?? 65536;
    const order = config.personaOrder ?? 0;
    const marketUrl = typeof config.marketUrl === 'string' && config.marketUrl.trim().length > 0
        ? config.marketUrl.trim()
        : MARKET_CATALOG_URL;
    const fallbackMarketDir = defaultMarketDir();
    const marketDir = resolvePath(typeof config.marketDir === 'string' && config.marketDir.trim().length > 0 ? config.marketDir.trim() : fallbackMarketDir, fallbackMarketDir);
    const marketCacheDir = join(marketDir, 'cache');
    // Default state/log live under the DSH home; make sure their folder exists
    // on startup even before the first write.
    ensureParentDir(stateFile);
    ensureParentDir(logFile);
    /** Plugin diagnostic logger: writes to a dedicated file AND the host console. */
    const log = (line) => {
        void appendLogFile(logFile, line);
        try {
            ctx.logger.info(`[workbuddy-experts] ${line}`);
        }
        catch { /* console best-effort */ }
    };
    // One-shot copy of the pre-0.3.3 home state file when the new default
    // location is in use; the old file is kept and only the new location is
    // read/written afterwards. Explicit custom stateFile paths are untouched.
    if (resolve(stateFile) === resolve(defaultStatePath) && migrateLegacyState(LEGACY_STATE_FILE, stateFile)) {
        log(`state: migrated legacy ${LEGACY_STATE_FILE} -> ${stateFile} (legacy file kept)`);
    }
    // Local packages under `root` plus market-installed packages under
    // `<marketDir>/installed`; duplicate ids prefer the local root package.
    const loadAllCatalog = async () => {
        const entries = [...await loadCatalog(root), ...await loadInstalledCatalog(marketDir)];
        const experts = [];
        const teams = [];
        const seen = new Set();
        for (const entry of entries) {
            const key = `${entry.kind}:${entry.id}`;
            if (seen.has(key))
                continue;
            seen.add(key);
            if (entry.kind === 'team')
                teams.push(entry);
            else
                experts.push(entry);
        }
        return { experts, teams };
    };
    let catalogPromise = null;
    const getCatalog = () => {
        if (catalogPromise === null)
            catalogPromise = loadAllCatalog();
        return catalogPromise;
    };
    const reloadCatalog = () => {
        catalogPromise = loadAllCatalog();
        return catalogPromise;
    };
    const store = new SelectionStore(stateFile);
    // ── Expert market helpers ────────────────────────────────────────────────
    // `cache-first` serves the on-disk catalog without network; `refresh` always
    // revalidates with the CDN (ETag 304 keeps the cached copy).
    const loadMarketCatalog = async (mode) => {
        if (mode === 'cache-first') {
            const cached = await readCachedCatalog(marketCacheDir, marketUrl);
            if (cached !== null)
                return cached;
        }
        return fetchExpertCatalog({ cacheDir: marketCacheDir, url: marketUrl });
    };
    const decorateInstalled = async (catalog) => {
        const records = await readInstalledRecords(marketDir);
        return catalog.entries.map((entry) => ({ ...entry, installed: records[entry.id] !== undefined }));
    };
    const marketErrorStatus = (error) => error instanceof MarketError ? error.status : 500;
    const marketErrorBody = (error) => ({
        error: error instanceof Error ? error.message : String(error),
        ...(error instanceof MarketError ? { code: error.code } : {}),
    });
    const parseMarketId = (body) => {
        return typeof body.id === 'string' && body.id.trim().length > 0 ? body.id.trim() : null;
    };
    // Per-session persona TEXT, kept in memory and read synchronously at prompt
    // assembly. dsh renders the system prompt once per model step and a section's
    // `text` may be a function evaluated with that step's assembly context, so we
    // register ONE global persona section whose text resolves the CURRENT agent's
    // session → here map. This makes the system prompt follow an expert/team switch
    // on the very next step with no per-agent re-registration.
    const personaTextBySession = new Map();
    const disposePersonaSection = ctx.systemPrompt.section({
        name: 'expert:persona',
        order,
        text: (assemblyContext) => {
            const agentId = assemblyContext?.agent?.id;
            return typeof agentId === 'string' ? (personaTextBySession.get(agentId) ?? '') : '';
        },
    });
    // ONE scope-gated skill provider in the GLOBAL layer. `agent.ctx.skills`
    // throws ("not injected"), so we can't register per-agent scope layers; a
    // global provider is consulted by every session's `skills.snapshot({scope})`,
    // and its `list` filters by the requesting session's selected entry, so only
    // THAT expert's (or team's) skills surface for that session.
    let expertProviderControl = null;
    let skillProviderDispose = null;
    try {
        skillProviderDispose = ctx.skills.registerProvider((control) => {
            const provider = createExpertSkillProvider(ctx, control, async (scope) => {
                const sessionId = sessionIdOf(scope);
                if (sessionId === null)
                    return null;
                const selection = await store.getSelection(sessionId);
                if (selection === null)
                    return null;
                const catalog = await getCatalog();
                if (selection.kind === 'team') {
                    return catalog.teams.find((team) => team.id === selection.id) ?? null;
                }
                return catalog.experts.find((expert) => expert.id === selection.id) ?? null;
            });
            expertProviderControl = provider;
            return provider;
        });
        log('skills: scope-gated global provider registered');
    }
    catch (error) {
        log(`skills: registerProvider threw: ${String(error)}`);
        skillProviderDispose = null;
    }
    // Selection changes just invalidate the skill catalog cache; the provider is
    // up-to-date because it reads the store per request.
    async function refreshExpertSkills() {
        if (expertProviderControl === null)
            return;
        expertProviderControl.invalidate();
        log('skills: catalog invalidated (selection/cleared changed)');
    }
    function truncatePersona(text) {
        return text.length > maxBytes ? `${text.slice(0, maxBytes)}\n\n[persona truncated at ${maxBytes} bytes]` : text;
    }
    /** Resolve the injected persona text for a decoded selection. */
    async function resolvePersona(selection) {
        const catalog = await getCatalog();
        if (selection.kind === 'team') {
            const team = catalog.teams.find((candidate) => candidate.id === selection.id);
            if (team === undefined)
                return { ok: false, error: `unknown team "${selection.id}"` };
            return { ok: true, text: teamPersonaText(team, maxBytes), team };
        }
        const expert = catalog.experts.find((candidate) => candidate.id === selection.id);
        if (expert === undefined)
            return { ok: false, error: `unknown expert "${selection.id}"` };
        const primary = expert.personas[0];
        if (primary === undefined)
            return { ok: false, error: `expert "${selection.id}" has no readable persona` };
        return { ok: true, text: truncatePersona(primary.text) };
    }
    /**
     * Apply (or clear) an expert/team selection for a session. Validates and
     * resolves the persona first, then persists the selection, updates the
     * in-memory persona table (read synchronously by the global persona section at
     * the next assembly), and refreshes the skill catalog cache.
     */
    async function select(sessionId, selection) {
        if (selection === null) {
            await store.setSelection(sessionId, null);
            personaTextBySession.delete(String(sessionId));
            await refreshExpertSkills();
            return { ok: true, applied: false };
        }
        const resolved = await resolvePersona(selection);
        if (!resolved.ok)
            return { ok: false, applied: false, error: resolved.error };
        await store.setSelection(sessionId, selection);
        personaTextBySession.set(String(sessionId), resolved.text);
        if (selection.kind === 'team') {
            const members = resolved.team?.members.filter((member) => member.role !== 'lead').length ?? 0;
            const skills = resolved.team?.skillDirs.length ?? 0;
            log(`select team "${selection.id}": persona text staged (${resolved.text.length} chars, ${members} member(s), ${skills} skill dir(s)); next assembly reflects it`);
        }
        else {
            log(`select "${selection.id}": persona text staged (${resolved.text.length} chars); next assembly reflects it`);
        }
        await refreshExpertSkills();
        return { ok: true, applied: true };
    }
    // Re-apply persisted selections when an agent is created/resumed. dsh 0.4.1
    // emits `agent/created` as a serial event whose payload is the single
    // listener argument (no separate subject argument).
    ctx.on('agent/created', async ({ agent }) => {
        const rawId = agent.id;
        if (typeof rawId !== 'string')
            return;
        const id = SessionId(rawId);
        const selection = await store.getSelection(rawId);
        if (selection === null)
            return;
        log(`agent/created ${rawId} -> replay persisted ${selection.kind} "${selection.id}"`);
        try {
            await select(id, selection);
        }
        catch (error) {
            log(`re-apply for "${rawId}" failed: ${String(error)}`);
        }
    });
    // ── HTTP data channel (the browser select reads/writes through this) ──────
    let webRegistered = false;
    const registerWebSurface = () => {
        if (webRegistered)
            return;
        const webServer = (ctx.get(WEB_SERVER_KEYS[0]) ?? ctx.get(WEB_SERVER_KEYS[1]));
        if (webServer === undefined)
            return;
        webRegistered = true;
        // Expert + team catalog (metadata only — no persona bodies over the wire).
        ctx.effect(() => webServer.register({
            kind: 'exact',
            path: `${PLUGIN_BASE}/catalog`,
            handler: async (_req, res) => {
                const catalog = await getCatalog();
                json(res, 200, {
                    experts: catalog.experts.map((e) => ({
                        kind: 'expert',
                        id: e.id,
                        ...personaLabels(e),
                        avatar: e.avatar,
                        defaultInitPrompt: e.defaultInitPrompt,
                    })),
                    teams: catalog.teams.map((team) => {
                        const lead = team.members.find((member) => member.role === 'lead');
                        return {
                            kind: 'team',
                            id: team.id,
                            ...personaLabels(team),
                            avatar: team.avatar,
                            defaultInitPrompt: team.defaultInitPrompt,
                            leadName: lead?.name ?? null,
                            memberCount: team.members.filter((member) => member.role !== 'lead').length,
                        };
                    }),
                });
            },
        }), 'workbuddy-experts: catalog route');
        // Current selection for a session (`?id=<sessionId>`).
        ctx.effect(() => webServer.register({
            kind: 'exact',
            path: `${PLUGIN_BASE}/current`,
            handler: async (req, res) => {
                const id = new URL(req.url ?? '/', 'http://x').searchParams.get('id');
                if (id === null)
                    return json(res, 400, { error: 'missing session id' });
                const selection = await store.getSelection(id);
                json(res, 200, {
                    sessionId: id,
                    kind: selection?.kind ?? null,
                    expertId: selection?.kind === 'expert' ? selection.id : null,
                    teamId: selection?.kind === 'team' ? selection.id : null,
                });
            },
        }), 'workbuddy-experts: current route');
        // Select/clear an expert or team for a session. Accepts `{kind, id}`,
        // `{expertId}`, `{teamId}`, or null fields to clear (legacy compatible).
        ctx.effect(() => webServer.register({
            kind: 'exact',
            path: `${PLUGIN_BASE}/select`,
            handler: async (req, res) => {
                if (req.method !== 'POST')
                    return json(res, 405, { error: 'use POST' });
                let body;
                try {
                    const parsed = await readJsonBody(req);
                    body = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
                        ? parsed
                        : {};
                }
                catch {
                    return json(res, 400, { error: 'invalid JSON body' });
                }
                const sessionId = typeof body.sessionId === 'string' && body.sessionId.length > 0 ? body.sessionId : null;
                if (sessionId === null)
                    return json(res, 400, { error: 'missing sessionId' });
                const parsed = parseSelectBody(body);
                if (!parsed.ok)
                    return json(res, 400, { error: parsed.error });
                const result = await select(SessionId(sessionId), parsed.selection);
                json(res, result.ok ? 200 : 400, result);
            },
        }), 'workbuddy-experts: select route');
        // Market catalog list (query: q, category, kind, installed=1).
        ctx.effect(() => webServer.register({
            kind: 'exact',
            path: `${PLUGIN_BASE}/market/catalog`,
            handler: async (req, res) => {
                if (req.method !== 'GET')
                    return json(res, 405, { error: 'use GET' });
                try {
                    const params = new URL(req.url ?? '/', 'http://x').searchParams;
                    const catalog = await loadMarketCatalog('cache-first');
                    const installedFlag = params.get('installed');
                    let entries = await decorateInstalled(catalog);
                    entries = filterMarketEntries(entries, {
                        q: params.get('q') ?? undefined,
                        category: params.get('category') ?? undefined,
                        kind: params.get('kind') ?? undefined,
                        installed: installedFlag === '1' || installedFlag === 'true',
                    });
                    json(res, 200, {
                        entries: entries.map(({ members: _members, ...item }) => item),
                        categories: catalog.categories,
                        total: entries.length,
                        fetchedAt: catalog.fetchedAt,
                        source: catalog.source,
                        warning: catalog.warning ?? null,
                    });
                }
                catch (error) {
                    log(`market catalog failed: ${String(error)}`);
                    json(res, marketErrorStatus(error), marketErrorBody(error));
                }
            },
        }), 'workbuddy-experts: market catalog route');
        // Market entry detail (metadata + members; never persona bodies).
        ctx.effect(() => webServer.register({
            kind: 'exact',
            path: `${PLUGIN_BASE}/market/detail`,
            handler: async (req, res) => {
                if (req.method !== 'GET')
                    return json(res, 405, { error: 'use GET' });
                const id = new URL(req.url ?? '/', 'http://x').searchParams.get('id');
                if (id === null || id.trim().length === 0)
                    return json(res, 400, { error: '缺少专家 id' });
                try {
                    const catalog = await loadMarketCatalog('cache-first');
                    const entry = catalog.entries.find((candidate) => candidate.id === id);
                    if (entry === undefined)
                        return json(res, 404, { error: `未找到专家 "${id}"` });
                    const records = await readInstalledRecords(marketDir);
                    const record = records[id] ?? null;
                    json(res, 200, {
                        entry: { ...entry, installed: record !== null },
                        installRecord: record,
                    });
                }
                catch (error) {
                    log(`market detail failed: ${String(error)}`);
                    json(res, marketErrorStatus(error), marketErrorBody(error));
                }
            },
        }), 'workbuddy-experts: market detail route');
        // Install one market entry (POST { id }), then refresh catalog + skills.
        ctx.effect(() => webServer.register({
            kind: 'exact',
            path: `${PLUGIN_BASE}/market/install`,
            handler: async (req, res) => {
                if (req.method !== 'POST')
                    return json(res, 405, { error: 'use POST' });
                let body;
                try {
                    const parsed = await readJsonBody(req);
                    body = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
                }
                catch {
                    return json(res, 400, { error: 'invalid JSON body' });
                }
                const id = parseMarketId(body);
                if (id === null)
                    return json(res, 400, { error: '缺少专家 id' });
                try {
                    const catalog = await loadMarketCatalog('cache-first');
                    const result = await installExpert({ id, marketDir, catalogUrl: marketUrl, catalog });
                    await reloadCatalog();
                    await refreshExpertSkills();
                    log(`market install "${id}" -> plugin "${result.plugin}" (${result.personaFiles.length} persona(s), ${result.skills.length} skill(s), ${result.warnings.length} warning(s))`);
                    json(res, 200, result);
                }
                catch (error) {
                    log(`market install "${id}" failed: ${String(error)}`);
                    json(res, marketErrorStatus(error), marketErrorBody(error));
                }
            },
        }), 'workbuddy-experts: market install route');
        // Uninstall one market entry (POST { id }), then refresh catalog + skills.
        ctx.effect(() => webServer.register({
            kind: 'exact',
            path: `${PLUGIN_BASE}/market/uninstall`,
            handler: async (req, res) => {
                if (req.method !== 'POST')
                    return json(res, 405, { error: 'use POST' });
                let body;
                try {
                    const parsed = await readJsonBody(req);
                    body = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
                }
                catch {
                    return json(res, 400, { error: 'invalid JSON body' });
                }
                const id = parseMarketId(body);
                if (id === null)
                    return json(res, 400, { error: '缺少专家 id' });
                try {
                    const result = await uninstallExpert({ id, marketDir });
                    await reloadCatalog();
                    await refreshExpertSkills();
                    log(`market uninstall "${id}" (plugin "${result.plugin}")`);
                    json(res, 200, result);
                }
                catch (error) {
                    log(`market uninstall "${id}" failed: ${String(error)}`);
                    json(res, marketErrorStatus(error), marketErrorBody(error));
                }
            },
        }), 'workbuddy-experts: market uninstall route');
        // Revalidate the catalog against the CDN (ETag-aware) and report counts.
        ctx.effect(() => webServer.register({
            kind: 'exact',
            path: `${PLUGIN_BASE}/market/refresh`,
            handler: async (req, res) => {
                if (req.method !== 'POST')
                    return json(res, 405, { error: 'use POST' });
                try {
                    const catalog = await loadMarketCatalog('refresh');
                    json(res, 200, {
                        ok: true,
                        total: catalog.entries.length,
                        categories: catalog.categories.length,
                        fetchedAt: catalog.fetchedAt,
                        source: catalog.source,
                        warning: catalog.warning ?? null,
                    });
                }
                catch (error) {
                    log(`market refresh failed: ${String(error)}`);
                    json(res, marketErrorStatus(error), marketErrorBody(error));
                }
            },
        }), 'workbuddy-experts: market refresh route');
    };
    registerWebSurface();
    ctx.on('internal/service', (serviceName) => {
        if (WEB_SERVER_KEYS.includes(serviceName))
            registerWebSurface();
    });
    // Clean up the global persona section + skill provider on plugin unload/HMR.
    ctx.effect(() => () => {
        disposePersonaSection();
        personaTextBySession.clear();
        if (skillProviderDispose !== null) {
            skillProviderDispose();
            skillProviderDispose = null;
        }
    }, 'workbuddy-experts: persona section + skills teardown');
    // Restore persisted selections (persona table + skills) at startup.
    void (async () => {
        try {
            const catalog = await getCatalog();
            log(`catalog: ${catalog.experts.length} expert(s), ${catalog.teams.length} team(s)`);
            const entries = await store.entries();
            for (const [sessionId, raw] of entries) {
                const selection = decodeSelection(raw);
                if (selection === null)
                    continue;
                const resolved = await resolvePersona(selection);
                if (!resolved.ok)
                    continue;
                personaTextBySession.set(sessionId, resolved.text);
            }
            await refreshExpertSkills();
            log(`startup restore: ${personaTextBySession.size} session(s) restored`);
        }
        catch (error) {
            log(`startup restore failed: ${String(error)}`);
        }
    })();
}
