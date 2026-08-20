/**
 * Per-session expert selection persistence.
 *
 * Pure Node module (node:fs + node:os only) so the store can be exercised
 * offline. State is a flat JSON map `{ [sessionId]: expertId | ... }`, loaded
 * once at construction and rewritten on every change. The file lives outside
 * any one session (default `~/.dsh-workbuddy-experts.json`), so a selection
 * survives refresh and full dsh restarts as long as the session id is stable.
 */
export type SelectionEntry = string | null;
/** In-memory state plus an async-ready load + atomic-ish save. */
export declare class SelectionStore {
    private readonly file;
    private data;
    private ready;
    constructor(file: string);
    private load;
    /** The expert id selected for a session, or null when none. */
    get(sessionId: string): Promise<string | null>;
    /** Set (or clear with null) a session's selection and persist it. */
    set(sessionId: string, expertId: string | null): Promise<void>;
    /** All currently-persisted selections as `[sessionId, expertId]` pairs. */
    entries(): Promise<Array<[string, string]>>;
}
/** Resolve a configured path (expanding `~`) to an absolute path. */
export declare function resolvePath(value: string | undefined, fallback: string): string;
/**
 * Best-effort append a timestamped line to a log file. Used by the host plugin
 * to keep a dedicated, easy-to-find trace (default `~/.dsh-workbuddy-experts.log`)
 * independent of the console/host logger.
 */
export declare function appendLogFile(file: string, line: string): Promise<void>;
