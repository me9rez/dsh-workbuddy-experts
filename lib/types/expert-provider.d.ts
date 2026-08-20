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
import type { ExpertEntry } from './catalog.ts';
/**
 * Resolve the selected expert for the requesting scope (the agent whose skills
 * catalog is being assembled). Return null to expose nothing for this scope.
 */
export type ExpertForScope = (scope: unknown) => Promise<ExpertEntry | null>;
/** Extract the session id from an agent scope (or null when not an agent). */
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
