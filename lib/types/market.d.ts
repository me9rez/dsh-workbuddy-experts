/**
 * Read-only local WorkBuddy expert library projection.
 *
 * Pure Node module (node:fs/promises + node:path only, no dsh imports, no
 * network, no cache, no installs): projects the packages scanned from the
 * local `root` catalog into the metadata shape the sidebar page consumes.
 */
import type { CatalogEntry } from './catalog.ts';
export declare const MARKET_AVATAR_PATH = "/plugins/dsh-workbuddy-experts/market/avatar";
export type MarketKind = 'agent' | 'team';
export interface MarketSkill {
    name: string;
    description: string;
}
export interface MarketMember {
    id: string;
    name: string;
    profession: string;
    role: string;
    avatar?: string;
}
/** One local expert/team as presented to the web UI (no persona bodies). */
export interface MarketEntry {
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
    skills: MarketSkill[];
    members: MarketMember[];
}
/** List projection (members and skill details omitted; `/market/detail` returns them). */
export type MarketListItem = Omit<MarketEntry, 'members' | 'skills'>;
export interface MarketFilter {
    q?: string;
    kind?: string;
    category?: string;
}
/**
 * Collect skills from the catalog entry's skill dirs. A dir may itself be a
 * skill (`SKILL.md` inside) or a container whose immediate children are skills.
 */
export declare function listSkills(skillDirs: readonly string[]): Promise<MarketSkill[]>;
/** Project one scanned catalog entry into local market metadata. */
export declare function projectEntry(entry: CatalogEntry): Promise<MarketEntry>;
export declare function projectCatalog(entries: readonly CatalogEntry[]): Promise<MarketEntry[]>;
export declare function toListItem(entry: MarketEntry): MarketListItem;
/** Filter projected local entries by search text, kind and category. */
export declare function filterMarketEntries(entries: readonly MarketEntry[], filter: MarketFilter): MarketEntry[];
/** Resolve an entry/member avatar file path, restricted to the package root. */
export declare function resolveAvatarPath(entries: readonly CatalogEntry[], id: string, memberId?: string | null): string | null;
