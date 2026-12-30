/**
 * A global-layer skill provider that shows ONLY the skills of the expert
 * selected for the requesting session.
 *
 * Why global + gated: `agent.ctx.skills` throws "not injected", so we cannot
 * register per-agent into scope layers. Instead we register ONE provider into
 * the GLOBAL layer (which `skills.snapshot({ scope })` for every session
 * consults) and in `list(options)` resolve the requesting agent's scope back
 * to its session → selected expert → return only THAT expert's skill dirs.
 * Sessions with no expert (or an expert without skills) see nothing extra.
 *
 * `options.scope` is the Agent; `agent.id` (=== `agent.session.id`) is the
 * same session id used by the selection store, so mapping is exact.
 */
import type { SkillProvider, SkillProviderControl } from '@deepseek-ai/dsh-skill';
/** Minimal shape a selected catalog entry needs for skill discovery. */
export interface SkillSource {
    id: string;
    skillDirs: readonly string[];
}
/**
 * Resolve the selected catalog entry for the requesting scope (the agent whose
 * skills catalog is being assembled). Return null to expose nothing.
 */
export type ExpertForScope = (scope: unknown) => Promise<SkillSource | null>;
/**
 * Extract the session id from an agent scope (or null when not an agent).
 *
 * dsh 0.4.1 subagents run with their own Agent/session id; a subagent created
 * from a selected session inherits that session's skills by mapping its scope
 * to the direct parent session (`session.header.parentSession` when
 * `origin === 'subagent'`). Deeper lineage is not walked, because only the
 * child's own header is visible from its scope.
 */
export declare function sessionIdOf(scope: unknown): string | null;
/**
 * Build a scope-gated skill provider.
 * @param ctx - the plugin root context (has filesystem access + `skills`).
 * @param control - the SkillProviderControl handed to `registerProvider`.
 * @param expertForScope - maps the requesting agent scope to its selected expert.
 */
export declare function createExpertSkillProvider(ctx: unknown, control: SkillProviderControl, expertForScope: ExpertForScope): SkillProvider & {
    invalidate(): void;
};
