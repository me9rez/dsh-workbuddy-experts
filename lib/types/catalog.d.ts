/**
 * WorkBuddy expert & team catalog scanner and persona normalizer.
 *
 * Pure Node module (node:fs + node:path only, no dsh imports) so the scanning
 * and path-normalization logic can be exercised offline by
 * `scripts/verify.mjs` without a dsh runtime.
 *
 * Single experts and teams are both read from `<root>/**` WorkBuddy packages:
 *   - `.codebuddy-plugin/plugin.json`  (`expertType: "agent"` or `"team"`)
 *   - `agents/*.md`                     (persona files; first/lead for teams)
 *   - `skills/*`                        (bundled skill roots)
 * Team packages may carry `teamInfo` (`leadAgent` / `memberAgents`) and a
 * `members` metadata array; persona files live in `agents/<id>.md`.
 *
 * Teams are also discovered from the dsh-side wb-market cache
 * (`<teamsRoot>/expert_center.json` + `<teamsRoot>/teams/<plugin>/*.md`), or
 * from bare `<teamsRoot>/teams/*` directories when the manifest is absent.
 * Unreadable sources are skipped and never affect single experts.
 */
export type CatalogKind = 'expert' | 'team';
/** One discovered expert package. */
export interface ExpertEntry {
    readonly kind: 'expert';
    /** Stable plugin id (plugin.json `name`), falling back to the dir name. */
    id: string;
    /** Human name (displayName zh → en → id). */
    name: string;
    /** Profession label (zh → en → ''). */
    profession: string;
    /** One-line description (displayDescription zh → en → ''). */
    description: string;
    /** Absolute avatar path, when present. */
    avatar?: string;
    /** Default init prompt (zh → en), when present. */
    defaultInitPrompt?: string;
    /** Absolute package root. */
    packageRoot: string;
    /** Parsed persona bodies (normalized). The first is the primary persona. */
    personas: ReadonlyArray<{
        path: string;
        text: string;
    }>;
    /** Absolute bundled skill roots registered by the manifest `skills` field. */
    skillDirs: string[];
}
/** One member of a team expert. */
export interface TeamMember {
    /** Member id (matches the persona filename / subagent name). */
    id: string;
    /** Display name (zh → en → frontmatter → id). */
    name: string;
    /** `lead` for the team lead, otherwise `member` (or the manifest's value). */
    role: string;
    /** Duty / profession label. */
    duty: string;
    /** Absolute local persona markdown path, or null when not available locally. */
    personaPath: string | null;
    /** Optional bundled skill roots for this member. */
    skillDirs: string[];
}
/** One discovered team expert. */
export interface TeamEntry {
    readonly kind: 'team';
    /** Stable team id (package/plugin name). */
    id: string;
    /** WorkBuddy plugin/package name owning the team. */
    plugin: string;
    /** Display name (zh → en → plugin). */
    name: string;
    profession: string;
    description: string;
    avatar?: string;
    defaultInitPrompt?: string;
    /** Absolute package root of the team. */
    packageRoot: string;
    /** All known members, including the lead (role === 'lead'). */
    members: TeamMember[];
    /** Lead persona path when a local file exists. */
    leadPersonaPath: string | null;
    /** Normalized lead persona text (synthesized fallback when the file is missing). */
    leadPersonaText: string;
    /** Bridge section appended after the lead persona (member table + dispatch rules). */
    bridgeText: string;
    /** Union of lead + member + team skill dirs, de-duplicated. */
    skillDirs: string[];
}
export type CatalogEntry = ExpertEntry | TeamEntry;
interface PersonaFrontmatter {
    name?: string;
    displayName?: string;
    profession?: string;
    role?: string;
}
/**
 * Scan `<rootDir>` for expert packages and return all agent experts and teams
 * found (`kind: 'expert' | 'team'`). A single unreadable/broken package is
 * skipped, never fatal to the rest.
 */
export declare function loadCatalog(rootDir: string): Promise<CatalogEntry[]>;
/** Parse one expert package; null when it is not an agent expert or unreadable. */
export declare function loadExpert(pkgRoot: string): Promise<ExpertEntry | null>;
/** Parse one team package; null when it is not a team package or unreadable. */
export declare function loadTeamPackage(pkgRoot: string): Promise<TeamEntry | null>;
/**
 * Parse the small subset of YAML frontmatter that persona files carry
 * (`name`, `role`, `displayName`, `profession`). Never throws.
 */
export declare function parsePersonaFrontmatter(text: string): PersonaFrontmatter;
/** Marker heading of the appended team dispatch bridge. */
export declare const TEAM_BRIDGE_MARKER = "## DSH \u56E2\u961F\u534F\u4F5C\u6865\u63A5";
/**
 * Build the bridge section for a team: the member table (id, display name,
 * duty, absolute persona path) plus DSH subagent dispatch rules. The lead's
 * persona is not part of the table.
 */
export declare function buildTeamBridge(members: readonly TeamMember[]): string;
/**
 * Scan `<teamsRoot>` for team experts from the dsh-side wb-market cache.
 * Sources:
 *   1. `<teamsRoot>/expert_center.json` entries with `expertType === 'team'`
 *      whose local persona dir `<teamsRoot>/teams/<plugin>/` exists;
 *   2. any other `<teamsRoot>/teams/*` directory with `.md` persona files
 *      (used as a fallback when the manifest is missing/corrupt).
 * Unreadable sources are skipped; this never throws.
 */
export declare function loadTeams(teamsRoot: string): Promise<TeamEntry[]>;
/**
 * Resolve the injected persona text for a team: the (truncated) lead persona
 * followed by the dispatch bridge. `maxBytes` applies to the lead persona only;
 * the bridge is always appended in full so member paths stay intact.
 */
export declare function teamPersonaText(team: TeamEntry, maxBytes: number): string;
/** Neutralize `{{...}}` groups so strict prompt interpolation cannot throw. */
export declare function neutralizeTemplate(text: string): string;
/**
 * Normalize a persona body written for the CodeBuddy/WorkBuddy runtime:
 * - `${CODEBUDDY_PLUGIN_ROOT}` (and a couple of near aliases) → the package
 *   root's absolute path, so `node "$CODEBUDDY_PLUGIN_ROOT/scripts/run.js"`
 *   becomes a runnable absolute command;
 * - any other `${UPPER_CASE_VAR}` placeholder → an explicit
 *   `[UNRESOLVED:<var>]` marker (never silently injected);
 * - any `{{...}}` double-brace group → neutralized to `[literal:<inner>]`.
 *   dsh's `renderPrompt` interpolates `{{variable}}` STRICTLY against the
 *   registered variables (model/cwd/...) and has no escape syntax: an unknown
 *   `{{x}}` in an injected persona would make prompt assembly throw. Because
 *   personas are arbitrary third-party text, we neutralise every double-brace
 *   group so a persona can never break assembly.
 */
export declare function normalizePersona(text: string, pkgRoot: string): string;
/**
 * Remove a leading YAML `---` frontmatter block. The WorkBuddy agent files
 * carry `name`/`description`/emoji/vibe metadata that is not meant for the
 * model; injecting it as a pseudo section header wastes tokens.
 */
export declare function stripFrontmatter(text: string): string;
export {};
