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
export type MarketKind = 'agent' | 'team';
export interface MarketMember {
    id: string;
    name: string;
    profession: string;
    role: string;
    avatar?: string;
}
export interface MarketSkill {
    name: string;
    description: string;
}
export interface MarketListItem {
    id: string;
    plugin: string;
    kind: MarketKind;
    name: string;
    profession: string;
    description: string;
    tags: string[];
    categoryId: string;
    categoryName: string;
    avatar: string;
    memberCount: number;
    leadName: string | null;
    skillCount: number;
    defaultInitPrompt?: string;
}
export interface MarketEntry extends MarketListItem {
    skills: MarketSkill[];
    members: MarketMember[];
}
export interface MarketCatalogResult {
    entries: MarketListItem[];
    total: number;
}
export interface MarketDetailResult {
    entry: MarketEntry;
}
/** Fetch the expert and team catalog (metadata only). */
export declare function fetchCatalog(): Promise<CatalogResult>;
/** Fetch the currently selected expert/team for a session. */
export declare function fetchCurrent(sessionId: string): Promise<CurrentResult>;
/** Select (or clear, with null) an expert/team for a session. */
export declare function selectSelection(sessionId: string, selection: Selection | null): Promise<SelectResult>;
/** Fetch the local expert library catalog (all entries; filtering happens in the page). */
export declare function fetchMarketCatalog(): Promise<MarketCatalogResult>;
/** Fetch one local entry's detail (metadata + team members + skills, no persona bodies). */
export declare function fetchMarketDetail(id: string): Promise<MarketDetailResult>;
