/**
 * Per-session expert selection persistence.
 *
 * Pure Node module (node:fs + node:os only) so the store can be exercised
 * offline. State is a flat JSON map `{ [sessionId]: expertId | ... }`, loaded
 * once at construction and rewritten on every change. The file lives outside
 * any one session (default `<dshHome>/workbuddy-experts/state.json`), so a
 * selection survives refresh and full dsh restarts as long as the session id
 * is stable.
 */
import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { constants, copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { join, isAbsolute } from 'node:path';
/** Persisted value for a team selection; older files store bare expert ids. */
export const TEAM_SELECTION_PREFIX = 'team:';
/** Encode a selection for the state file (`team:<id>` for teams, plain id for experts). */
export function encodeSelection(selection) {
    if (selection === null)
        return null;
    return selection.kind === 'team' ? `${TEAM_SELECTION_PREFIX}${selection.id}` : selection.id;
}
/** Decode a state value; a legacy bare string is treated as a single expert id. */
export function decodeSelection(raw) {
    if (typeof raw !== 'string' || raw.length === 0)
        return null;
    if (raw.startsWith(TEAM_SELECTION_PREFIX)) {
        const id = raw.slice(TEAM_SELECTION_PREFIX.length);
        return id.length > 0 ? { kind: 'team', id } : null;
    }
    return { kind: 'expert', id: raw };
}
/** In-memory state plus an async-ready load + atomic-ish save. */
export class SelectionStore {
    file;
    data = {};
    ready;
    constructor(file) {
        this.file = file;
        this.ready = this.load();
    }
    async load() {
        try {
            const text = await readFile(this.file, 'utf8');
            const parsed = JSON.parse(text);
            if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
                this.data = parsed;
            }
        }
        catch {
            this.data = {};
        }
    }
    /** The raw persisted selection value (expert id or `team:<id>`), or null when none. */
    async get(sessionId) {
        await this.ready;
        return this.data[sessionId] ?? null;
    }
    /** The decoded selection for a session, or null when none. */
    async getSelection(sessionId) {
        return decodeSelection(await this.get(sessionId));
    }
    /** Set (or clear with null) a session's raw selection value and persist it. */
    async set(sessionId, value) {
        await this.ready;
        if (value === null)
            delete this.data[sessionId];
        else
            this.data[sessionId] = value;
        try {
            await mkdir(dirname(this.file), { recursive: true });
            await writeFile(this.file, JSON.stringify(this.data, null, 2), 'utf8');
        }
        catch {
            // Persistence is best-effort; in-memory state stays authoritative for today.
        }
    }
    /** Set (or clear with null) a typed selection and persist it. */
    async setSelection(sessionId, selection) {
        await this.set(sessionId, encodeSelection(selection));
    }
    /** All currently-persisted selections as `[sessionId, rawValue]` pairs. */
    async entries() {
        await this.ready;
        return Object.entries(this.data);
    }
}
/** Expand a leading `~` / `~/` / `~\` like DSH's `expandHomePath`. */
export function expandHomePath(path) {
    if (path === '~')
        return homedir();
    if (path.startsWith('~/') || path.startsWith('~\\'))
        return join(homedir(), path.slice(2));
    return path;
}
/**
 * DSH home (`$DSH_HOME` when non-blank, else `~/.dsh`), mirroring DSH 0.4.1's
 * `@deepseek-ai/dsh-home-paths` `resolveDshHome`; kept local so the plugin has
 * no dependency on that private util package.
 */
export function resolveDshHome(env = process.env) {
    const fromEnv = env.DSH_HOME;
    const raw = fromEnv !== undefined && fromEnv.trim().length > 0 ? fromEnv : join(homedir(), '.dsh');
    return resolve(expandHomePath(raw));
}
/** Default per-session state file: `<dshHome>/workbuddy-experts/state.json`. */
export function defaultStateFile(env = process.env) {
    return join(resolveDshHome(env), 'workbuddy-experts', 'state.json');
}
/** Default diagnostic log file: `<dshHome>/workbuddy-experts/workbuddy-experts.log`. */
export function defaultLogFile(env = process.env) {
    return join(resolveDshHome(env), 'workbuddy-experts', 'workbuddy-experts.log');
}
/** Absolute pre-0.3.3 default state file in the user's home directory. */
export const LEGACY_STATE_FILE = join(homedir(), '.dsh-workbuddy-experts.json');
/** Resolve a configured path (expanding `~`) to an absolute path. */
export function resolvePath(value, fallback) {
    const expanded = expandHomePath(value ?? fallback);
    return isAbsolute(expanded) ? expanded : join(process.cwd(), expanded);
}
/** Best-effort create the parent directory of a state/log file at startup. */
export function ensureParentDir(file) {
    try {
        mkdirSync(dirname(file), { recursive: true });
    }
    catch {
        // Best-effort; later writes report their own errors.
    }
}
/**
 * Copy the legacy home state file to the new default location once, only when
 * the new file does not exist yet. The legacy file is kept untouched; returns
 * whether a copy happened.
 */
export function migrateLegacyState(legacyFile, stateFile) {
    if (resolve(legacyFile) === resolve(stateFile))
        return false;
    try {
        if (existsSync(stateFile) || !existsSync(legacyFile))
            return false;
        mkdirSync(dirname(stateFile), { recursive: true });
        copyFileSync(legacyFile, stateFile, constants.COPYFILE_EXCL);
        return true;
    }
    catch {
        return false;
    }
}
/**
 * Best-effort append a timestamped line to a log file. Used by the host plugin
 * to keep a dedicated, easy-to-find trace (default
 * `<dshHome>/workbuddy-experts/workbuddy-experts.log`) independent of the
 * console/host logger.
 */
export async function appendLogFile(file, line) {
    try {
        await mkdir(dirname(file), { recursive: true });
        await appendFile(file, `[${new Date().toISOString()}] ${line}\n`, 'utf8');
    }
    catch {
        // Logging is best-effort; never fail plugin operations on a write error.
    }
}
