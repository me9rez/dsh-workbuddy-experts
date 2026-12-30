/**
 * Per-session expert selection persistence.
 *
 * Pure Node module (node:fs + node:os only) so the store can be exercised
 * offline. State is a flat JSON map `{ [sessionId]: expertId | ... }`, loaded
 * once at construction and rewritten on every change. The file lives outside
 * any one session (default `~/.dsh-workbuddy-experts.json`), so a selection
 * survives refresh and full dsh restarts as long as the session id is stable.
 */
export type SelectionKind = 'expert' | 'team';
/** A selected catalog entry: a single expert or a team. */
export interface Selection {
    kind: SelectionKind;
    id: string;
}
export type SelectionEntry = string | null;
/** Persisted value for a team selection; older files store bare expert ids. */
export declare const TEAM_SELECTION_PREFIX = "team:";
/** Encode a selection for the state file (`team:<id>` for teams, plain id for experts). */
export declare function encodeSelection(selection: Selection | null): string | null;
/** Decode a state value; a legacy bare string is treated as a single expert id. */
export declare function decodeSelection(raw: string | null | undefined): Selection | null;
/** In-memory state plus an async-ready load + atomic-ish save. */
export declare class SelectionStore {
    private readonly file;
    private data;
    private ready;
    constructor(file: string);
    private load;
    /** The raw persisted selection value (expert id or `team:<id>`), or null when none. */
    get(sessionId: string): Promise<string | null>;
    /** The decoded selection for a session, or null when none. */
    getSelection(sessionId: string): Promise<Selection | null>;
    /** Set (or clear with null) a session's raw selection value and persist it. */
    set(sessionId: string, value: string | null): Promise<void>;
    /** Set (or clear with null) a typed selection and persist it. */
    setSelection(sessionId: string, selection: Selection | null): Promise<void>;
    /** All currently-persisted selections as `[sessionId, rawValue]` pairs. */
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
