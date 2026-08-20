/** Props injected by the slot for a specific session. */
export interface ExpertSelectProps {
    sessionId: string;
}
/**
 * The composer-adjacent expert picker for one session. The dropdown is rendered
 * through a portal to `document.body` at `position: fixed`, anchored to the
 * trigger's own bounding rect. The panel follows the model-picker (ModelSelect)
 * presentation: the list groups experts by profession and each option shows a
 * bold name plus a fully-wrapping description (no single-line ellipsis), so
 * long descriptions are displayed in full.
 */
export declare function ExpertSelect({ sessionId }: ExpertSelectProps): import("react").JSX.Element;
