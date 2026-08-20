/**
 * WorkBuddy expert catalog scanner and persona normalizer.
 *
 * Pure Node module (node:fs + node:path only, no dsh imports) so the scanning
 * and path-normalization logic can be exercised offline by
 * `scripts/verify.mjs` without a dsh runtime.
 *
 * Reads the CodeBuddy/WorkBuddy-formatted expert packages under
 * `<root>/**` where each expert dir carries:
 *   - `.codebuddy-plugin/plugin.json`  (manifest, `expertType: "agent"`)
 *   - `agents/*.md`                     (persona)
 *   - `skills/*`                        (bundled skill roots, exposed but not
 *                                        wired in v1)
 */
/** One discovered expert package. */
export interface ExpertEntry {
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
/**
 * Scan `<rootDir>` for expert packages and return the agent experts found.
 * A single unreadable/broken package is skipped, never fatal to the rest.
 */
export declare function loadCatalog(rootDir: string): Promise<ExpertEntry[]>;
/** Parse one expert package; null when it is not an agent expert or unreadable. */
export declare function loadExpert(pkgRoot: string): Promise<ExpertEntry | null>;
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
