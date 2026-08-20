/**
 * Browser-side client for the workbuddy-experts HTTP channel. The client talks
 * to the host through the web server's `/plugins/dsh-workbuddy-experts/*`
 * routes (the same relative-fetch channel dsh-agent-teams uses for its panel).
 */
export interface ExpertSummary {
    id: string;
    displayName: string;
    profession: string;
    description: string;
    avatar?: string;
    defaultInitPrompt?: string;
}
export interface CatalogResult {
    experts: ExpertSummary[];
}
export interface CurrentResult {
    sessionId: string;
    expertId: string | null;
}
export interface SelectResult {
    ok: boolean;
    applied: boolean;
    error?: string;
}
/** Fetch the expert catalog (metadata only). */
export declare function fetchCatalog(): Promise<CatalogResult>;
/** Fetch the currently selected expert for a session. */
export declare function fetchCurrent(sessionId: string): Promise<CurrentResult>;
/** Select (or clear, with null) an expert for a session. */
export declare function selectExpert(sessionId: string, expertId: string | null): Promise<SelectResult>;
