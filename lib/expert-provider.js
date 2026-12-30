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
import { FileSystemSkillProvider } from '@deepseek-ai/dsh-skill-filesystem';
/**
 * Extract the session id from an agent scope (or null when not an agent).
 *
 * dsh 0.4.1 subagents run with their own Agent/session id; a subagent created
 * from a selected session inherits that session's skills by mapping its scope
 * to the direct parent session (`session.header.parentSession` when
 * `origin === 'subagent'`). Deeper lineage is not walked, because only the
 * child's own header is visible from its scope.
 */
export function sessionIdOf(scope) {
    const agent = scope;
    if (agent === null || agent === undefined)
        return null;
    const header = agent.session?.header;
    if (header !== undefined && header.origin === 'subagent' && typeof header.parentSession === 'string') {
        return header.parentSession;
    }
    if (typeof agent.id === 'string')
        return agent.id;
    if (agent.session !== null && typeof agent.session === 'object' && typeof agent.session.id === 'string') {
        return agent.session.id;
    }
    return null;
}
/**
 * Build a scope-gated skill provider.
 * @param ctx - the plugin root context (has filesystem access + `skills`).
 * @param control - the SkillProviderControl handed to `registerProvider`.
 * @param expertForScope - maps the requesting agent scope to its selected expert.
 */
export function createExpertSkillProvider(ctx, control, expertForScope) {
    // Reuse one FileSystemSkillProvider per expert (they hold watchers/state).
    const innerByExpert = new Map();
    const innerFor = (expert, name) => {
        const tag = `${expert.id}:${name}`;
        let inner = innerByExpert.get(tag);
        if (inner === undefined) {
            inner = new FileSystemSkillProvider(ctx, control, {
                providerName: `experts:${expert.id}`,
                includeDefaultRoots: false,
                customSkillDirs: [...expert.skillDirs],
            });
            innerByExpert.set(tag, inner);
        }
        return inner;
    };
    return {
        name: 'experts',
        invalidate() {
            control.invalidate();
        },
        async list(options) {
            const expert = await expertForScope(options.scope);
            if (expert === null || expert.skillDirs.length === 0)
                return [];
            const inner = innerFor(expert, 'list');
            const output = await inner.list(options);
            const raw = Array.isArray(output) ? output : output.candidates;
            // The inner FileSystemSkillProvider stamps candidates with its own
            // provider name (`experts:<id>`); dsh validates `candidate.provider ===
            // provider.name` and drops a mismatch, so rebrand them to THIS provider.
            return raw.map((candidate) => ({ ...candidate, provider: 'experts' }));
        },
        async get(candidate, options) {
            const expert = await expertForScope(options.scope);
            if (expert === null)
                return undefined;
            const inner = innerFor(expert, 'get');
            const def = await inner.get(candidate, options);
            if (def === undefined)
                return undefined;
            return { ...def, provider: 'experts' };
        },
    };
}
