/**
 * Local expert library panel: read-only view of the WorkBuddy experts and
 * teams already downloaded under the local `root` (projected by the host from
 * the catalog scan via `/plugins/dsh-workbuddy-experts/market/*`). No network,
 * no install/uninstall/refresh.
 */
import { type ReactNode } from 'react';
/** Sidebar launcher glyph (rendered at the size the sidebar asks for). */
export declare function MarketPanelIcon({ size, active }: {
    size: number;
    active: boolean;
}): ReactNode;
export declare function MarketPage(): ReactNode;
