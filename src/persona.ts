/**
 * Per-agent persona injection.
 *
 * dsh assembles the system prompt once per model step (see
 * `dsh-agent-loop/lib/index.js` `preStep` → `systemPrompt.assemble`). A prompt
 * section registered on an Agent's scoped context is included for that agent
 * and survives until its disposer runs — so registering the chosen expert's
 * persona here makes the next step carry the new identity, and re-registering
 * (after disposing the old one) switches it immediately.
 *
 * We register under the reserved `deployment:persona-prefix` section name at
 * order 0 (dsh 0.4.1 rename of `deployment:persona`), which dsh treats as
 * scoped-shadows-global: it replaces the deployment's default persona for this
 * agent without `complete: true`, so the harness identity, tool guidance and
 * runtime context are all preserved (the user's chosen "merge / keep dsh
 * tooling" mode).
 */

import type { Agent } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-system-prompt'

/** The reserved global persona section name; a scoped shadow overrides it. */
export const PERSONA_SECTION = 'deployment:persona-prefix'
/** Prompt order of the persona slot (the first section a model reads). */
export const PERSONA_ORDER = 0

/** Global prompt section name for the selected expert/team persona. */
export const EXPERT_PERSONA_SECTION = 'expert:persona'

/**
 * Custom replacement notice for every change of `expert:persona`. DSH keeps
 * earlier system messages verbatim and only appends a delta notice; the
 * default notice ("The earlier instructions from expert:persona ...") made
 * models treat the initial persona text as the base identity, so spell out
 * that ALL earlier expert:persona text (including the initial system message)
 * is replaced/revoked.
 */
export const EXPERT_PERSONA_REPLACEMENT =
  'ALL earlier expert:persona expert/team persona and team-bridge instructions are replaced or revoked, including the expert/team persona injected in the initial system prompt (not only the most recent section). 此前所有 expert:persona 专家/专家团人设与团队桥接内容（包括初始系统提示中的那一段）均被取代或撤销，不再适用。'

/** Section text after a session's expert/team selection is cleared. */
export const EXPERT_PERSONA_REVOKED_TEXT =
  '当前未选择任何专家或专家团。先前由 expert:persona 注入的所有专家/专家团人设与团队桥接内容（包括初始系统提示中的那一段）均已撤销，不再适用。请按 DeepSeek Harness 默认助手身份回答，不要沿用或扮演任何先前专家/团队成员。'

/** Retirement notice when the plugin unloads after persona admission. */
export const EXPERT_PERSONA_RETIREMENT =
  'workbuddy-experts was unloaded: ALL earlier expert:persona expert/team persona and team-bridge instructions are revoked, including the persona injected in the initial system prompt. 先前由 expert:persona 注入的全部专家/专家团人设与团队桥接内容（包括初始系统提示中的那一段）均已撤销，请按 DeepSeek Harness 默认助手身份回答，不要沿用或扮演任何先前专家/团队成员。'

export interface ExpertPersonaSection {
  readonly name: string
  readonly order: number
  readonly text: (context: unknown) => string
  readonly replacement: string
  readonly retirement: string
}

/** Build the `expert:persona` section definition with explicit transition notices. */
export function createExpertPersonaSection(order: number, text: (context: unknown) => string): ExpertPersonaSection {
  return {
    name: EXPERT_PERSONA_SECTION,
    order,
    text,
    replacement: EXPERT_PERSONA_REPLACEMENT,
    retirement: EXPERT_PERSONA_RETIREMENT,
  }
}

export type PersonaDisposer = () => void

/**
 * Register `text` as the agent's persona and return the exact disposer.
 * Registration takes effect at the next system-prompt assembly (next step).
 */
export function applyPersona(agent: Agent, text: string, order: number = PERSONA_ORDER): PersonaDisposer {
  if (agent.ctx === undefined || agent.ctx.systemPrompt === undefined) {
    throw new Error(`workbuddy-experts: agent "${agent.id}" has no scoped systemPrompt service`)
  }
  return agent.ctx.systemPrompt.section({
    name: PERSONA_SECTION,
    order,
    text,
  })
}
