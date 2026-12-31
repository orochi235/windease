## A named grid span can end on the wrong side of the explicit grid
- where: src/react/dnd/gridDropLines.ts:168 (gridSpanLength)
- scenario: A CSS grid has three explicit columns, a line named stop after the first, and a child with grid-column: -6 / span stop. The child starts two lines before the explicit grid. CSS searches forward past the leading implicit lines to stop. Windease counts the first leading implicit line as stop and assigns the child to just one track. The authored-area path in useDropIntentTarget accepts that in-bounds assignment even when the child's rectangle spans more tracks, so the child contributes insertion seams to the wrong set of tracks.
- evidence: read
- severity: medium
- size: line
- cause: named span counts implicit lines opposite the search direction
- confidence: sure

## Dot runs can hide valid CSS grid area names from drop geometry
- where: src/react/dnd/gridDropLines.ts:82 (gridLines)
- scenario: A CSS grid declares grid-template-areas: "left...right" with three explicit columns. CSS reads left, a blank cell, and right. Windease reads the whole string as a single area name. With a child assigned to right and another child in implicit column 5, Windease can resolve both edges of right to the same implicit line at column 5 and accept that in-bounds track. The right-hand child contributes a drop seam in column 5 instead of column 3.
- evidence: read
- severity: medium
- size: function
- cause: area parser splits only at whitespace
- confidence: sure

## A delayed popover toggle can move the fallback ghost behind a newer modal
- where: src/react/dnd/overlayMount.ts:255 (useOverlayMount)
- scenario: A page cancels the overlay host's own beforetoggle, causing the fallback mount tested in dragOverlay.test.tsx. During the drag, a handler shows a manual popover and then opens a modal over it in the same task. The modal's open-attribute observer records the modal first. The earlier popover's queued toggle task then moves it to the end of observed and remounts the ghost inside it. The modal is still above the popover and can cover the ghost for the rest of the drag.
- evidence: read
- severity: low
- size: function
- cause: observer delivery order is treated as top-layer entry order
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/gridDropLines.ts
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 3 findings, files read: 10 -->
