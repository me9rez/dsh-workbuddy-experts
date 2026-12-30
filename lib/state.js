/**
 * Per-session expert selection persistence.
 *
 * Pure Node module (node:fs + node:os only) so the store can be exercised
 * offline. State is a flat JSON map `{ [sessionId]: expertId | ... }`, loaded
 * once at construction and rewritten on every change. The file lives outside
 * any one session (default `~/.dsh-workbuddy-experts.json`), so a selection
 * survives refresh and full dsh restarts as long as the session id is stable.
 */
import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { dirname } from 'node:path';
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
/** Resolve a configured path (expanding `~`) to an absolute path. */
export function resolvePath(value, fallback) {
    const raw = value ?? fallback;
    const expanded = raw.startsWith('~/') || raw === '~'
        ? join(homedir(), raw.slice(1))
        : raw;
    return isAbsolute(expanded) ? expanded : join(process.cwd(), expanded);
}
/**
 * Best-effort append a timestamped line to a log file. Used by the host plugin
 * to keep a dedicated, easy-to-find trace (default `~/.dsh-workbuddy-experts.log`)
 * independent of the console/host logger.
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
