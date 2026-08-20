/**
 * Browser plugin for dsh-workbuddy-experts: injects the per-session expert
 * picker into the composer area. Every session renders its own control that
 * reads/writes the host's HTTP channel, so choosing an expert there tells the
 * host to (re)inject that expert's persona into the session.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client';
/** Required client service: the UI slot registry. */
export declare const inject: readonly ['slots'];
/**
 * Composer slot for the expert picker. `conversation.input.right` is a dock on
 * the right side INSIDE the composer card (alongside the `conversation.input.model`
 * seat); `conversation.input.dock` was the full-width strip above the composer.
 * Change this constant if a profile exposes a different in-input slot.
 */
export declare const EXPERT_SLOT = "conversation.input.right";
export declare function apply(ctx: ClientContext): void;
