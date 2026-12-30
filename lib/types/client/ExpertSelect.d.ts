/** Props injected by the slot for a specific session. */
export interface ExpertSelectProps {
    sessionId: string;
}
/**
 * The composer-adjacent expert/team picker for one session. The dropdown is
 * rendered through a portal to `document.body` at `position: fixed`, anchored
 * to the trigger's own bounding rect. Experts are grouped by profession; teams
 * appear first in their own group with a "团队" badge. Each option shows a bold
 * name plus a fully-wrapping description (no single-line ellipsis).
 */
export declare function ExpertSelect({ sessionId }: ExpertSelectProps): import("react").JSX.Element;
