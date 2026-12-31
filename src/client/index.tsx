/**
 * Browser plugin for dsh-workbuddy-experts: injects the per-session expert
 * picker into the composer area and the read-only "本地专家" sidebar entry +
 * page (local WorkBuddy experts only). Every session renders its own control
 * that reads/writes the host's HTTP channel, so choosing an expert there tells
 * the host to (re)inject that expert's persona into the session.
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
// Type-only imports: bring the renderer's `ctx.slots` service and the
// conversation SlotMap augmentation into this program.
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { ExpertSelect, type ExpertSelectProps } from './ExpertSelect.tsx'
import { MarketPage, MarketPanelIcon } from './MarketPage.tsx'

/** Required client service: the UI slot registry. */
export const inject = ['slots'] as const

/**
 * Composer slot for the expert picker. `conversation.input.right` is a dock on
 * the right side INSIDE the composer card (alongside the `conversation.input.model`
 * seat); `conversation.input.dock` was the full-width strip above the composer.
 * Change this constant if a profile exposes a different in-input slot.
 */
export const EXPERT_SLOT = 'conversation.input.right'

/** Shared main-panel key and sidebar launcher id for the local expert library page. */
export const MARKET_PANEL_ID = 'workbuddy-expert-market'

interface SidebarPanelIconOwnerProps {
  readonly size: number
  readonly active: boolean
}

// Mirror the layout/sidebar slot contracts this bundle registers into. Declared
// locally so the client compiles without depending on the layout/sidebar dev
// packages; runtime names and shapes match dsh 0.4.1's ui-layout/ui-sidebar.
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface SlotMap {
    /** Central panel selected by sidebar entry id (ui-layout). */
    'main': { kind: 'keyed'; scope: 'root' }
    /** Global panel icons; list id addresses the matching main panel (ui-sidebar). */
    'sidebar.panellist': { kind: 'list'; scope: 'root'; owner: SidebarPanelIconOwnerProps }
  }
}

export function apply(ctx: ClientContext): void {
  // In-input slots are LIST slots: each registration carries an `id` (not
  // `key`) plus an optional `order`, mirroring the model-seat and goal-bar
  // registrations.
  ctx.slots.inject(EXPERT_SLOT, () => ctx.slots.register({
    name: EXPERT_SLOT,
    id: 'workbuddy-experts',
    order: 10,
    inject: (sessionId: string): ExpertSelectProps => ({ sessionId }),
  }, ExpertSelect))

  // Local expert library panel (main keyed slot) + its sidebar launcher row.
  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: MARKET_PANEL_ID,
  }, MarketPage))
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: MARKET_PANEL_ID,
    order: 20,
    label: '本地专家',
  }, MarketPanelIcon))
}
