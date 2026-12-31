/**
 * Browser plugin for dsh-workbuddy-experts: injects the per-session expert
 * picker into the composer area and the read-only "本地专家" sidebar entry +
 * page (local WorkBuddy experts only). Every session renders its own control
 * that reads/writes the host's HTTP channel, so choosing an expert there tells
 * the host to (re)inject that expert's persona into the session.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis';
/** Required client service: the UI slot registry. */
export declare const inject: readonly ['slots'];
/**
 * Composer slot for the expert picker. `conversation.input.right` is a dock on
 * the right side INSIDE the composer card (alongside the `conversation.input.model`
 * seat); `conversation.input.dock` was the full-width strip above the composer.
 * Change this constant if a profile exposes a different in-input slot.
 */
export declare const EXPERT_SLOT = "conversation.input.right";
/** Shared main-panel key and sidebar launcher id for the local expert library page. */
export declare const MARKET_PANEL_ID = "workbuddy-expert-market";
interface SidebarPanelIconOwnerProps {
    readonly size: number;
    readonly active: boolean;
}
declare module '@deepseek-ai/dsh-client-ui-slots/client' {
    interface SlotMap {
        /** Central panel selected by sidebar entry id (ui-layout). */
        'main': {
            kind: 'keyed';
            scope: 'root';
        };
        /** Global panel icons; list id addresses the matching main panel (ui-sidebar). */
        'sidebar.panellist': {
            kind: 'list';
            scope: 'root';
            owner: SidebarPanelIconOwnerProps;
        };
    }
}
export declare function apply(ctx: ClientContext): void;
export {};
