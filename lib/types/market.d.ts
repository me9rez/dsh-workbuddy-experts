/**
 * Read-only local WorkBuddy expert library projection.
 *
 * Pure Node module (node:fs/promises + node:path only, no dsh imports, no
 * network, no cache, no installs): projects the packages scanned from the
 * local `root` catalog into the metadata shape the sidebar page consumes.
 */
import type { CatalogEntry } from './catalog.ts';
export declare const MARKET_AVATAR_PATH = "/plugins/dsh-workbuddy-experts/market/avatar";
/** Limits for the read-only skill preview endpoints. */
export declare const MAX_SKILL_CONTENT_BYTES: number;
export declare const MAX_SKILL_FILE_BYTES: number;
export declare const MAX_SKILL_ATTACHMENTS = 100;
export declare const MAX_PERSONA_PREVIEW_BYTES: number;
/** Text extensions that `/market/skill-file` may preview. */
export declare const SKILL_TEXT_EXTENSIONS: ReadonlySet<string>;
export interface MarketSkillFile {
    path: string;
    size: number;
}
export interface MarketSkillDetail {
    plugin: string;
    id: string;
    name: string;
    description: string;
    content: string;
    attachments: MarketSkillFile[];
    attachmentsTruncated: boolean;
}
export interface MarketSkillFileContent {
    path: string;
    content: string;
    size: number;
}
export interface MarketMemberDetail {
    id: string;
    name: string;
    profession: string;
    role: string;
    content: string;
    path: string;
}
/** Error carrying the HTTP status the read-only skill routes should return. */
export declare class MarketError extends Error {
    readonly status: number;
    constructor(status: number, message: string);
}
/** A plugin/skill query value must be a single safe path segment. */
export declare function isSafeMarketName(value: string): boolean;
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
/** Public plugin id of an entry, as accepted by the skill preview routes. */
export declare function marketPluginOf(entry: CatalogEntry): string;
/** Read one skill's SKILL.md content and its attachment list (read-only, local). */
export declare function readMarketSkill(entries: readonly CatalogEntry[], plugin: string, skill: string): Promise<MarketSkillDetail>;
/** Read one text attachment inside a skill directory, with path/size/type checks. */
export declare function readMarketSkillFile(entries: readonly CatalogEntry[], plugin: string, skill: string, rawPath: string): Promise<MarketSkillFileContent>;
/**
 * Read one team member's persona markdown (or a single expert's primary
 * persona) from the local package. Paths are realpath-checked against both the
 * package root and the configured catalog root.
 */
export declare function readMarketMember(entries: readonly CatalogEntry[], root: string, plugin: string, member?: string | null): Promise<MarketMemberDetail>;
