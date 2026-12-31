## Percentage gaps between wrapped lines select a seam on the wrong line
- where: src/react/dnd/flowSeams.ts:151 (flowDirection)
- scenario: A horizontal wrapping flex container has a definite 400px height and row-gap: 10%, with consecutive rows packed 40px apart. Hover in the gap, 5px below the first row and horizontally over the first pane's leading half. The gap is read as 10 screen pixels, so seamInLines treats the 40px separation as stretched space and chooses the seam before the first pane. The gap should select the seam before the second row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Percentage gaps parsed as pixel lengths
- confidence: sure

## An out-of-flow child can turn a vertical list's drop seams horizontal
- where: src/react/dnd/flowSeams.ts:24 (flowAxis)
- scenario: A flow-rendered zone has two vertically stacked block panes and a third absolutely positioned pane beside the first one, with overlapping vertical extents. Put the absolute pane second in DOM order and drag a pane from another zone into the upper right of the first block. Axis inference sees the first block and absolute pane side by side and chooses x. The absolute pane is then excluded from the seam candidates, but the right half of the first block still means insert after it even though the pointer is in the upper half of the vertical list.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: Axis inference includes children excluded from flow insertion
- confidence: sure

## A grid gutter can skip the first pane of the next row
- where: src/react/dnd/flowSeams.ts:104 (seamInLines)
- scenario: A two-column CSS grid has 100px rows, a 20px row gap, and 30px-tall cards in the second row. The left card is aligned to the end of its cell and the right card to the start. At y=110, in the gap after a filled first row, the right card's box starts at y=120 and the left card's box starts at y=190. The right card is the nearest pane ahead and its box never overlaps the left card on the cross axis. The resolver returns the seam before the right card, even though the gap should insert before the entire second row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Painted box overlap substitutes for CSS grid row membership
- confidence: sure

## A full-viewport closed shadow host can block a drag with no modal open
- where: src/react/dnd/pointerDrag.ts:151 (watchModals)
- scenario: Put a light-DOM DragHandle in a slot of a full-viewport component with a closed shadow root. The grip uses pointer-events: none and has a small off-center icon with pointer-events: auto. Press that icon and move beyond the threshold. The document hit test at the grip center and all four viewport corners sees the same shadow host when its background covers the viewport. The closed-modal heuristic treats those hits as a backdrop and refuses the drag even though the icon received the press and no modal is open.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Closed-host hit pattern cannot distinguish a backdrop from background content
- confidence: likely

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/flowSeams.ts
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/paneGeometry.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 4 findings, files read: 11 -->
