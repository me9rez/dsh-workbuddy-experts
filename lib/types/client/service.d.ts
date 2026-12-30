/**
 * Browser-side client for the workbuddy-experts HTTP channel. The client talks
 * to the host through the web server's `/plugins/dsh-workbuddy-experts/*`
 * routes (the same relative-fetch channel dsh-agent-teams uses for its panel).
 */
export type SelectionKind = 'expert' | 'team';
export interface Selection {
    kind: SelectionKind;
    id: string;
}
export interface ExpertSummary {
    id: string;
    displayName: string;
    profession: string;
    description: string;
    avatar?: string;
    defaultInitPrompt?: string;
    kind?: 'expert';
}
export interface TeamSummary {
    id: string;
    displayName: string;
    profession: string;
    description: string;
    avatar?: string;
    defaultInitPrompt?: string;
    kind?: 'team';
    leadName?: string | null;
    memberCount?: number;
}
export interface CatalogResult {
    experts: ExpertSummary[];
    teams?: TeamSummary[];
}
export interface CurrentResult {
    sessionId: string;
    kind?: SelectionKind | null;
    expertId: string | null;
    teamId?: string | null;
}
export interface SelectResult {
    ok: boolean;
    applied: boolean;
    error?: string;
}
/** Fetch the expert and team catalog (metadata only). */
export declare function fetchCatalog(): Promise<CatalogResult>;
/** Fetch the currently selected expert/team for a session. */
export declare function fetchCurrent(sessionId: string): Promise<CurrentResult>;
/** Select (or clear, with null) an expert/team for a session. */
export declare function selectSelection(sessionId: string, selection: Selection | null): Promise<SelectResult>;
