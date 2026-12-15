## Keyboard reveal focuses an inactive tab instead of the pane shown
- where: src/react/RevealHandle.tsx:43 (focusRevealed)
- scenario: Bury a strip pane that contains a stack with tabs A and B, with B active and A first in child order. Activate the reveal button with Enter. Both tabs have visible lifecycle, so the walk focuses A even though the stack only renders B. The reveal button disappears and the focus adapter has no wrapper to focus. Focus should go to a rendered descendant.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus handoff follows store child order without consulting layout visibility
- confidence: sure

## Workspace seam measurements cut off roots that visibly overflow their CSS parent
- where: src/react/Workspace.tsx:194 (measure)
- scenario: Put a 240px flex-none sidebar in a 200px nested shell with visible overflow, and place the other workspace root starting at x=260. The sidebar paints through x=240, but its measured right edge is clamped to x=200. The seam is drawn at x=230 instead of x=250 and drag bounds use a 200px sidebar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: every parent content box is treated as an overflow clip
- confidence: sure

## Grabbing a grid span handle reorders the grid before resizing
- where: src/react/affordance-hit.ts:30 (raiseOnPress)
- scenario: In an auto-placed two-column grid with `resizable: true` and `raise: 'click'`, put a two-column panel A before panel B. Press A's horizontal span handle without moving. Its single affected pane slips through the tiled-seam guard, so the press raises A to the end of child order and moves it to a different row. A span handle should leave the tile in place until the resize changes its span.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tiled resize detection only accounts for strip, split and multi-pane handles
- confidence: sure

## Focus inside an open shadow root leaves the model on the previous pane
- where: src/react/focus/FocusProvider.tsx:102 (onFocusIn)
- scenario: Place a custom element with an open shadow root and a text input inside pane B. With pane A selected, tab into the input. The first composed-path entry is the input inside the shadow root, and its `closest()` cannot reach B's wrapper. The browser caret moves to B, but the store selection and roving tab stop remain on A. The event's retargeted host belongs to B and can identify the pane.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: composed focus event is resolved using non-composed ancestor traversal
- confidence: sure

## Navigation can stall on a workspace root that was withheld by zoom
- where: src/react/focus/FocusProvider.tsx:330 (onKeyDown)
- scenario: Give two workspace roots placed layouts with explicit viewports, and zoom one containing two panes. The withheld root still has positive child placements derived from its explicit viewport. If its pane is next in F6 order from the current pane, resolution picks it and the DOM guard then discards the result. Repeated F6 presses keep choosing the same withheld pane instead of cycling to the other visible pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: workspace visibility is checked after choosing the navigation destination
- confidence: sure

## Inner scrolling is canceled out of a flow pane's published position
- where: src/react/focus/useFlowGeometry.ts:53 (measure)
- scenario: Place a nested flow container in a strategy slot, with a DOM scroller between the parent shell and the slot and the slot positioned inside that scroller. Scroll it 40px down. The flow child and the slot move up 40px in the DOM, while the registry's strategy origin stays fixed. Subtracting the moved slot's DOM position from the fixed origin cancels the child's movement, even when a key refreshes all measurements. Directional navigation scores the child at its old position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: origin compensation treats scroller displacement as slot transition lag
- confidence: likely

## Unmounting the last flow geometry writer loses a surviving renderer's rect
- where: src/react/focus/useFlowGeometry.ts:118 (observeFlow cleanup)
- scenario: Mount two flow renderers for the same container under one GeometryProvider, then remove the one that most recently measured, leaving the other stationary and memoized. Cleanup removes the shared child entry and commits the deletion without refreshing the remaining registered measurement. The surviving pane drops out of geometry and can lose its entry tab stop until a later measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup deletes the current writer's entry without restoring a surviving writer
- confidence: sure

## Coincident workspace reveal handles remove each other's pointer targets
- where: src/react/affordances.tsx:257 (AffordanceLayer)
- scenario: Declare horizontal hide seams A–C and B–C, with A and B both before C. Hide A and B using `store.hideNode`. Both reveal handles use C's left edge and get identical rects. Each rect is added to the other's clipping bands, which reduces both buttons to zero height. The user cannot drag either root open even though both reveal buttons remain in the tab order.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: symmetric exclusion of neighboring reveals assumes their drawn rects are disjoint
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 8 findings, files read: 8 -->
