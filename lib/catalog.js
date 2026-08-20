/**
 * WorkBuddy expert catalog scanner and persona normalizer.
 *
 * Pure Node module (node:fs + node:path only, no dsh imports) so the scanning
 * and path-normalization logic can be exercised offline by
 * `scripts/verify.mjs` without a dsh runtime.
 *
 * Reads the CodeBuddy/WorkBuddy-formatted expert packages under
 * `<root>/**` where each expert dir carries:
 *   - `.codebuddy-plugin/plugin.json`  (manifest, `expertType: "agent"`)
 *   - `agents/*.md`                     (persona)
 *   - `skills/*`                        (bundled skill roots, exposed but not
 *                                        wired in v1)
 */
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
/** Pick a localized string, preferring zh then en. */
function pick(value) {
    if (value === undefined || value === null)
        return '';
    if (typeof value === 'string')
        return value;
    if (typeof value === 'object') {
        const o = value;
        if (typeof o.zh === 'string')
            return o.zh;
        if (typeof o.en === 'string')
            return o.en;
    }
    return '';
}
/**
 * Scan `<rootDir>` for expert packages and return the agent experts found.
 * A single unreadable/broken package is skipped, never fatal to the rest.
 */
export async function loadCatalog(rootDir) {
    let names;
    try {
        names = await readdir(rootDir);
    }
    catch {
        return [];
    }
    const entries = [];
    for (const name of names) {
        if (name.startsWith('.'))
            continue;
        const entry = await loadExpert(resolve(rootDir, name));
        if (entry !== null)
            entries.push(entry);
    }
    return entries;
}
/** Parse one expert package; null when it is not an agent expert or unreadable. */
export async function loadExpert(pkgRoot) {
    let raw;
    try {
        raw = await readFile(join(pkgRoot, '.codebuddy-plugin', 'plugin.json'), 'utf8');
    }
    catch {
        return null;
    }
    let json;
    try {
        json = JSON.parse(raw);
    }
    catch {
        return null;
    }
    // Only single-agent experts in v1; teams and connector-only packages are out
    // of the current scope.
    if (json.expertType !== undefined && json.expertType !== 'agent')
        return null;
    const personas = [];
    const agentRefs = Array.isArray(json.agents) ? json.agents : [];
    for (const ref of agentRefs) {
        const path = resolve(pkgRoot, ref);
        try {
            const text = normalizePersona(await readFile(path, 'utf8'), pkgRoot);
            personas.push({ path, text });
        }
        catch {
            // Skip unreadable agent files; the expert may still be selectable via others.
        }
    }
    if (personas.length === 0)
        return null;
    const skillDirs = (Array.isArray(json.skills) ? json.skills : [])
        .map((s) => resolve(pkgRoot, s))
        .filter((s) => s.length > 0);
    const id = json.name ?? json.agentName ?? json.name ?? pkgRoot.split(/[\\/]/).pop() ?? pkgRoot;
    return {
        id,
        name: pick(json.displayName) || id,
        profession: pick(json.profession),
        description: pick(json.displayDescription),
        avatar: json.avatar !== undefined ? resolve(pkgRoot, json.avatar) : undefined,
        defaultInitPrompt: pick(json.defaultInitPrompt) || undefined,
        packageRoot: pkgRoot,
        personas,
        skillDirs,
    };
}
/**
 * Normalize a persona body written for the CodeBuddy/WorkBuddy runtime:
 * - `${CODEBUDDY_PLUGIN_ROOT}` (and a couple of near aliases) → the package
 *   root's absolute path, so `node "$CODEBUDDY_PLUGIN_ROOT/scripts/run.js"`
 *   becomes a runnable absolute command;
 * - any other `${UPPER_CASE_VAR}` placeholder → an explicit
 *   `[UNRESOLVED:<var>]` marker (never silently injected);
 * - any `{{...}}` double-brace group → neutralized to `[literal:<inner>]`.
 *   dsh's `renderPrompt` interpolates `{{variable}}` STRICTLY against the
 *   registered variables (model/cwd/...) and has no escape syntax: an unknown
 *   `{{x}}` in an injected persona would make prompt assembly throw. Because
 *   personas are arbitrary third-party text, we neutralise every double-brace
 *   group so a persona can never break assembly.
 */
export function normalizePersona(text, pkgRoot) {
    const stripped = stripFrontmatter(String(text));
    return stripped.replace(/\$\{CODEBUDDY_PLUGIN_ROOT\}/gi, pkgRoot)
        .replace(/\$\{([A-Z][A-Z0-9_]*)\}/g, (_m, key) => `[UNRESOLVED:${key}]`)
        .replace(/\{\{([^{}]*)\}\}/g, (_m, inner) => `[literal:${inner.trim()}]`);
}
/**
 * Remove a leading YAML `---` frontmatter block. The WorkBuddy agent files
 * carry `name`/`description`/emoji/vibe metadata that is not meant for the
 * model; injecting it as a pseudo section header wastes tokens.
 */
export function stripFrontmatter(text) {
    const match = /^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text);
    return match === null ? text : text.slice(match[0].length);
}
