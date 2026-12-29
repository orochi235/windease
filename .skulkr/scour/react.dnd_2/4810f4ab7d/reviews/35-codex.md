## Insertion can target a sticky pane underneath the pane the pointer is over
- where: src/react/dnd/useDropIntentTarget.ts:1222 (useDropIntentTarget)
- scenario: A wrapped layout has a sticky pane scrolled under a higher-layer floating pane. With an ordinary insert drop, a pointer over the floating pane's exposed area where the two overlap is resolved only against the sticky pane, so the insertion seam can land at the sticky pane's slot. The same overlap uses the upper pane for a structural drop when the pointer is in its stack band.
- evidence: read
- severity: medium
- size: function
- cause: sticky hit selection compares depth only among sticky panes
- confidence: sure

## An insertion immediately after a CSS grid pane can jump past intervening children
- where: src/react/dnd/useDropIntentTarget.ts:499 (trackSeam)
- scenario: In a CSS grid flow Zone with children A, B, C in that order, explicitly place A and C in the first row and B in the second. In the first row between A's right edge and the distant C, just beyond A, the resolver returns the index before C, after B. These two panes do not share an order seam, so the pointer near A should use the seam immediately after A.
- evidence: read
- severity: medium
- size: line
- cause: increasing indices are treated as adjacent
- confidence: sure

## A CSS-hidden pane can intercept a placed container’s drop
- where: src/react/dnd/useDropIntentTarget.ts:411 (visibleDropChild)
- scenario: Keep a child lifecycle-visible in a placed container and hide its positioned element with a responsive CSS rule using `display: none`. The visibility check still admits it, and the base-layout path supplies its normal nonzero rectangle without measuring its CSS box. A drop in that blank rectangle can ask to stack or split onto the hidden pane, and ordinary inserts can use its invisible midpoint.
- evidence: read
- severity: medium
- size: function
- cause: base-layout hit testing admits CSS elements with no box
- confidence: sure

## A late stylesheet can leave a reorder grip unable to claim touch
- where: src/react/dnd/useReorderSources.ts:327 (bindGripDisplay)
- scenario: Mount a marked reorder grip as a block, then load a code-split stylesheet that makes it an ordinary inline span. A stylesheet inserted into the document head is outside the watched nodes, and there need be no window or query-container resize. The grip stays unmarked for inline-block conversion, so its `touch-action: none` stops taking effect and a swipe cancels the reorder press.
- evidence: read
- severity: medium
- size: function
- cause: display refresh omits stylesheet changes outside the grip tree
- confidence: sure

## A stack’s selected tab disappears from an external strip when its header fills the viewport
- where: src/react/dnd/useStack.ts:120 (useStack)
- scenario: Set a stack’s viewport height to its top header size, with two visible tabs and the second selected. A strip in the stack’s layout scope reports the second tab because the strategy still puts its zero-height body in placements. A strip outside that scope reports no active tab because the hook asks the navigation-oriented `shownChildren` query, which suppresses bodies below its size cutoff.
- evidence: read
- severity: low
- size: function
- cause: tab selection uses different queries inside and outside the layout scope
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 5 findings, files read: 5 -->
