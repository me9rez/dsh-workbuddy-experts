/**
 * Browser plugin for dsh-workbuddy-experts: injects the per-session expert
 * picker into the composer area. Every session renders its own control that
 * reads/writes the host's HTTP channel, so choosing an expert there tells the
 * host to (re)inject that expert's persona into the session.
 */
import { ExpertSelect } from './ExpertSelect.js';
/** Required client service: the UI slot registry. */
export const inject = ['slots'];
/**
 * Composer slot for the expert picker. `conversation.input.right` is a dock on
 * the right side INSIDE the composer card (alongside the `conversation.input.model`
 * seat); `conversation.input.dock` was the full-width strip above the composer.
 * Change this constant if a profile exposes a different in-input slot.
 */
export const EXPERT_SLOT = 'conversation.input.right';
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
}
