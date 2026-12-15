## CSS flow leaves the target pane full-size under the advertised layout preview
- where: src/react/stories/DropOnEdge.stories.tsx:183 (SplitOnDrop)
- scenario: Enable CSS flow, leave splitPreview on layout, and drag Alpha to the top edge of Bravo. The explanation promises Bravo will shrink to its committed size while hovering. The root Container takes its flow branch, which only draws a half-slot overlay over the full-size Bravo. The story should describe the overlay-only behavior for this combination.
- evidence: read
- severity: low
- size: line
- cause: preview instructions ignore the flow setting
- confidence: sure

## A second close request silently replaces the pending confirmation
- where: src/react/stories/DesktopControls.stories.tsx:137 (ControlsDesktop)
- scenario: Set onClose to confirm, request Close on Notes, then request Close on Mail before answering. The first prompt disappears and the same Close action now acts on Mail. The story leaves both window controls active but only stores the latest request, so the first request is discarded without a Close or Cancel answer.
- evidence: read
- severity: low
- size: function
- cause: a single replaceable confirmation ID with no modal or queue
- confidence: sure

## Attached aura tabs jump to the top and stretch over their host during an aura drag
- where: src/react/stories/ExoticBoard.stories.tsx:660 (AuraSlot)
- scenario: Attach an aura to a unit, then start dragging a second affordable aura. The first aura was a 26-pixel tab along the unit's bottom edge. Mounting the live drop container at inset zero places that same tab at the top and stretches it across the host's height, because the unit's horizontal strip uses the default cross-axis alignment of stretch. The tab jumps back on release. The drop target can cover the whole unit while the existing attachments stay in their bottom strip.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-board.css
- size: function
- cause: the full-card drop surface replaces the tab layout
- confidence: sure

## A regular tap cannot open a hand card's detail view
- where: src/react/stories/ExoticBoard.stories.tsx:766 (CardFace)
- scenario: On a touch client where a tap dispatches click and a drag hold produces no contextmenu event, a hand card can be turned by tapping and dragged by holding, but its printed rules cannot be brought up in the lightbox. The face exposes inspection only via onContextMenu even though the touch hold is assigned to dragging. An explicit inspection action would make the same details available on touch.
- evidence: read
- severity: low
- size: function
- cause: inspection depends on a context-menu gesture
- confidence: sure

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx

<!-- done: 4 findings, files read: 3 -->
