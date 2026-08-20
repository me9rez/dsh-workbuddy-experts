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
    /** The expert id selected for a session, or null when none. */
    async get(sessionId) {
        await this.ready;
        return this.data[sessionId] ?? null;
    }
    /** Set (or clear with null) a session's selection and persist it. */
    async set(sessionId, expertId) {
        await this.ready;
        if (expertId === null)
            delete this.data[sessionId];
        else
            this.data[sessionId] = expertId;
        try {
            await mkdir(dirname(this.file), { recursive: true });
            await writeFile(this.file, JSON.stringify(this.data, null, 2), 'utf8');
        }
        catch {
            // Persistence is best-effort; in-memory state stays authoritative for today.
        }
    }
    /** All currently-persisted selections as `[sessionId, expertId]` pairs. */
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
