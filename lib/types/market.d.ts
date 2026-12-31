/**
 * WorkBuddy public expert marketplace (expert_center.json) client, cache and
 * installer. Pure Node module (node:fs/promises + node:path + fetch only, no
 * dsh imports) so `scripts/verify.mjs` can exercise it offline with a fake
 * fetch implementation.
 *
 * Catalog download: ETag revalidation (`meta.json` + `catalog.json` in
 * `cacheDir`), 16MB response cap, timeout, explicit User-Agent; a network
 * failure falls back to the cached catalog.
 *
 * Installation: writes a self-contained package under
 * `<marketDir>/installed/<plugin>/` with a `.codebuddy-plugin/plugin.json`
 * (the CDN manifest when available, otherwise synthesized from the center
 * entry), the lead/member persona markdown files and any skill `SKILL.md`
 * that can be fetched; records live in `<marketDir>/installed.json`. The
 * existing catalog scanner (`loadCatalog`) then reads those packages like any
 * local root package.
 */
import { type CatalogEntry } from './catalog.ts';
export declare const MARKET_ORIGIN = "https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace";
export declare const MARKET_CATALOG_URL = "https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace/expert_center.json";
export declare const MAX_CATALOG_BYTES: number;
export type MarketKind = 'agent' | 'team';
export type CatalogSource = 'network' | 'not-modified' | 'cache';
/** Fetch-compatible function; injectable for offline tests. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
/** Error carrying an HTTP-ish status so routes can answer precisely. */
export declare class MarketError extends Error {
    status: number;
    code: string;
    constructor(message: string, status?: number, code?: string);
}
export interface MarketCategory {
    id: string;
    name: string;
    description: string;
}
export interface MarketMember {
    id: string;
    name: string;
    profession: string;
    role: string;
    avatar?: string;
    promptFile?: string;
}
/** One marketplace entry as presented to the web UI (no persona bodies). */
export interface MarketEntry {
    id: string;
    plugin: string;
    kind: MarketKind;
    agentName: string;
    name: string;
    profession: string;
    description: string;
    tags: string[];
    categoryId: string;
    categoryName: string;
    avatar: string;
    members: MarketMember[];
    /** Non-lead member count for teams, 0 for single experts (matches /catalog). */
    memberCount: number;
    leadName: string | null;
    defaultInitPrompt?: string;
    quickPrompts: string[];
    promptFile: string;
    installed?: boolean;
}
/** List projection (members omitted; `/market/detail` returns them). */
export type MarketListItem = Omit<MarketEntry, 'members'>;
export interface MarketCatalog {
    entries: MarketEntry[];
    categories: MarketCategory[];
    fetchedAt: number;
    etag: string;
    source: CatalogSource;
    warning?: string;
}
export interface InstalledRecord {
    id: string;
    plugin: string;
    kind: MarketKind;
    name: string;
    installedAt: string;
    personaFiles: string[];
    skills: string[];
    warnings: string[];
}
export interface InstallResult {
    ok: true;
    id: string;
    plugin: string;
    kind: MarketKind;
    name: string;
    packageRoot: string;
    personaFiles: string[];
    skills: string[];
    warnings: string[];
    installedAt: string;
}
/** Resolve the default market dir under DSH home (`$DSH_HOME` or `~/.dsh`). */
export declare function defaultMarketDir(env?: NodeJS.ProcessEnv): string;
/** Base URL that serves `plugins/...`, `avatars/...` and `/expert_center.json`. */
export declare function marketBaseUrl(catalogUrl?: string): string;
/** Validate a single path segment (plugin dir name). */
export declare function validatePluginName(raw: string): string;
/**
 * Turn a center `promptFile` (`/plugins/<plugin>/agents/x.md`, or an absolute
 * URL with that pathname) into a package-relative path. Returns null for any
 * traversal, backslash, drive/colon, empty segment or plugin mismatch.
 */
export declare function packageRelPath(promptFile: string | undefined | null, plugin: string): string | null;
/** Resolve `rel` under `pkgRoot`, refusing any escape from the package dir. */
export declare function resolvePackagePath(pkgRoot: string, rel: string): string;
/** Map the raw `expert_center.json` payload to the market display model. */
export declare function mapCenterCatalog(raw: unknown, baseUrl: string): {
    entries: MarketEntry[];
    categories: MarketCategory[];
};
/** Read the cached catalog from disk without any network access; null when absent/corrupt. */
export declare function readCachedCatalog(cacheDir: string, catalogUrl?: string): Promise<MarketCatalog | null>;
export interface FetchCatalogOptions {
    cacheDir: string;
    url?: string;
    fetchImpl?: FetchLike;
    timeoutMs?: number;
}
/**
 * Fetch `expert_center.json` with ETag revalidation. On 304 or a network
 * failure the on-disk cache is reused; without a cache a failure throws.
 */
export declare function fetchExpertCatalog(options: FetchCatalogOptions): Promise<MarketCatalog>;
export declare function readInstalledRecords(marketDir: string): Promise<Record<string, InstalledRecord>>;
/** Scan the installed market packages with the existing catalog scanner. */
export declare function loadInstalledCatalog(marketDir: string): Promise<CatalogEntry[]>;
export interface InstallOptions {
    id: string;
    marketDir: string;
    catalogUrl?: string;
    fetchImpl?: FetchLike;
    timeoutMs?: number;
    /** Pre-loaded catalog (skips reading/fetching the catalog again). */
    catalog?: MarketCatalog;
}
/**
 * Install one marketplace entry into `<marketDir>/installed/<plugin>/` and
 * record it in `installed.json`. Required persona downloads fail the whole
 * install (no partial package, no synthetic persona); a missing plugin.json
 * is synthesized from the center entry.
 */
export declare function installExpert(options: InstallOptions): Promise<InstallResult>;
export interface UninstallOptions {
    id: string;
    marketDir: string;
}
/** Remove an installed market package and its record. */
export declare function uninstallExpert(options: UninstallOptions): Promise<{
    ok: true;
    id: string;
    plugin: string;
    packageRoot: string;
}>;
/** Filter market entries by the `/market/catalog` query parameters. */
export declare function filterMarketEntries(entries: readonly MarketEntry[], query: {
    q?: string;
    category?: string;
    kind?: string;
    installed?: boolean;
}): MarketEntry[];
