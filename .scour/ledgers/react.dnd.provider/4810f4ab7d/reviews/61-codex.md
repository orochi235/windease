## A viewport-sized closed shadow host can make its grips look blocked by a modal
- where: src/react/dnd/pointerDrag.ts:144 (watchModals)
- scenario: Mount a pane and its DragHandle inside the closed shadow root of a custom element that fills the viewport. When document.elementFromPoint retargets the grip's center and all four viewport corners to that host, closedModalAt reports a modal even with no dialog open. The press reaches its threshold and the drag is refused.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: top-level hit-test retargeting treated as proof of a dialog
- confidence: sure

## A named grid span can count lines on the wrong side of the explicit grid
- where: src/react/dnd/gridDropLines.ts:153 (gridSpanLength)
- scenario: Give a drop grid two explicit columns with a named line between them. Give a child grid-column-start: -5 and grid-column-end: span 1 line-name so it spans from a leading implicit column to that named line. The forward search counts the next leading implicit line as a name match and returns one track. CSS only assumes matching implicit lines past the far side in the search direction, so the child spans through the named explicit line. Recognition of occupied tracks can miss the child's insertion seams.
- evidence: read
- severity: low
- fix: src/react/dnd/gridDropLines.ts
- size: line
- cause: implicit line names applied on both sides of a span search
- confidence: likely

## Large fixed repeats move end-relative grid drop seams away from their panes
- where: src/react/dnd/gridDropLines.ts:53 (gridTrackList)
- scenario: Use a scrollable timeline with grid-template-columns: repeat(1500, 24px) and a pane in the final column via grid-column: -2 / -1. In a browser that lays out all 1500 columns and exposes the authored repeat, the parser declares only 1000 explicit columns. The geometry fit can try different offsets, but it cannot recover the correct explicit boundaries when both early and end-relative panes anchor the grid. Occupancy can be assigned to the wrong columns, shifting the drop seams away from the panes.
- evidence: read
- severity: low
- fix: src/react/dnd/gridDropLines.ts
- size: function
- cause: fixed repeat expansion silently truncates explicit tracks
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
