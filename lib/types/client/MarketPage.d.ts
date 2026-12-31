/**
 * Expert market panel: browses the WorkBuddy public expert catalog served by
 * the host (`/plugins/dsh-workbuddy-experts/market/*`), shows detail with team
 * members, and installs/uninstalls packages into the DSH-home market dir.
 * Installed entries join the regular /catalog and the composer picker.
 */
import { type ReactNode } from 'react';
/** Sidebar launcher glyph (rendered at the size the sidebar asks for). */
export declare function MarketPanelIcon({ size, active }: {
    size: number;
    active: boolean;
}): ReactNode;
export declare function MarketPage(): ReactNode;
