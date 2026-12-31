/**
 * Browser plugin for dsh-workbuddy-experts: injects the per-session expert
 * picker into the composer area and the read-only "本地专家" sidebar entry +
 * page (local WorkBuddy experts only). Every session renders its own control
 * that reads/writes the host's HTTP channel, so choosing an expert there tells
 * the host to (re)inject that expert's persona into the session.
 */
import { ExpertSelect } from './ExpertSelect.js';
import { MarketPage, MarketPanelIcon } from './MarketPage.js';
/** Required client service: the UI slot registry. */
export const inject = ['slots'];
/**
 * Composer slot for the expert picker. `conversation.input.right` is a dock on
 * the right side INSIDE the composer card (alongside the `conversation.input.model`
 * seat); `conversation.input.dock` was the full-width strip above the composer.
 * Change this constant if a profile exposes a different in-input slot.
 */
export const EXPERT_SLOT = 'conversation.input.right';
/** Shared main-panel key and sidebar launcher id for the local expert library page. */
export const MARKET_PANEL_ID = 'workbuddy-expert-market';
export function apply(ctx) {
    // In-input slots are LIST slots: each registration carries an `id` (not
    // `key`) plus an optional `order`, mirroring the model-seat and goal-bar
    // registrations.
    ctx.slots.inject(EXPERT_SLOT, () => ctx.slots.register({
        name: EXPERT_SLOT,
        id: 'workbuddy-experts',
        order: 10,
        inject: (sessionId) => ({ sessionId }),
    }, ExpertSelect));
    // Local expert library panel (main keyed slot) + its sidebar launcher row.
    ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: MARKET_PANEL_ID,
    }, MarketPage));
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: MARKET_PANEL_ID,
        order: 20,
        label: '本地专家',
    }, MarketPanelIcon));
}
