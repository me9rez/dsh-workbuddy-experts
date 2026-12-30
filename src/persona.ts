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
