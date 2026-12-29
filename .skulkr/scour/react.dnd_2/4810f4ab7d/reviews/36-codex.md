## Moving a marked handle between reorder wrappers can remove its touch-claim styling
- where: src/react/dnd/useReorderSources.ts:453 (bindHandlePolicy)
- scenario: Move an inline marked handle from wrapper A to wrapper B in the same document, with B's mutation observer responding before A's. B installs the inline-block mark needed for touch-action. A sees that B now owns the policy attribute and preserves it, but still releases A's display binding, which removes the inline-block mark. The handle remains inline and can lose its touch drag until a later display refresh.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: display-mark cleanup has no ownership check
- confidence: sure

## A descendant class change can leave a reorder grip with stale display styling
- where: src/react/dnd/useReorderSources.ts:299 (watchTreeDisplay)
- scenario: Give a marked span a child icon and style the grip with `.card:has(.icon.expanded) [data-windease-handle] { display: block }`. Initially the span is inline and gets the generated inline-block override. Toggle expanded on the icon while the grip stays mounted. The icon and its parent can both be below the set of watched nodes when the icon is nested in an inner wrapper. The observer ignores the change, so the generated important display declaration continues to override the new block layout.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: display invalidation only follows watched nodes and their immediate children
- confidence: sure

## A boxless flow pane can capture a structural drop in an empty grid cell
- where: src/react/dnd/useDropIntentTarget.ts:481 (drawnBox)
- scenario: A flow Zone uses CSS grid and a display: contents pane has visible children explicitly placed in its first and third cells. With stackOnDrop enabled, hover the empty middle cell. The union of the two child boxes contains the pointer, and the resolver treats the gap as the center of the pane and asks to stack onto it. The pointer is over no part of that pane, so it should resolve as an insertion.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: structural hit-testing uses a union rectangle for disjoint boxes
- confidence: sure

## A drop on a pane in overlapping grid rows can use the seam of the row behind it
- where: src/react/dnd/useDropIntentTarget.ts:967 (flowDropResolver)
- scenario: Configure a placed two-column grid with 100px rows and gap -60, as supported by the grid strategy. The second row starts 40px below the first and is painted above it at equal depth. Drop over the second row in the overlap with no structural drop options. Both tracks contain the pointer, but the first track always wins, so the insertion seam names children in the first row instead of the visible second row under the cursor.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: track selection takes the first geometric hit without paint order
- confidence: sure

## Visible content under a boxless hidden wrapper cannot be targeted
- where: src/react/dnd/useDropIntentTarget.ts:449 (drawnNodes)
- scenario: In a flow Zone, set a display: contents pane to visibility:hidden and give its visible tile visibility:visible. CSS paints the tile and allows pointer input, but the resolver returns no drawn nodes before looking inside the wrapper. The painted tile supplies no insertion geometry and cannot receive a stack or split.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: inherited visibility is treated like display:none
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 5 findings, files read: 5 -->
