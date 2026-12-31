## Percentage grid gaps can send a drop to the previous row
- where: src/react/dnd/flowSeams.ts:149 (flowDirection)
- scenario: Use a 400px-tall two-column CSS grid with 100px rows and a row-gap of 10%. Drop at (175, 110), in the 40px gutter after the first row, with a pane in each cell. The gap is read as 10px, so seamInLines treats the point as nearer the previous row and inserts beside its second pane. A point in that gutter should insert before the first pane of the next row.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: computed percentage parsed as pixels
- confidence: sure

## A zero-height grid row can turn a gutter drop into an insertion at the start
- where: src/react/dnd/flowSeams.ts:104 (seamInLines)
- scenario: In a CSS flow grid with two columns, set the row heights to 100px, 0px, and 100px with a 20px row gap. Keep the middle-row panes mounted with zero-height boxes, and drop at y=110. The next pane is in the zero-height row at y=120, but strict overlap excludes even that pane from the candidates. The resulting -1 is mapped to seam 0, sending the drop ahead of the first row instead of after it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero-extent line fails to overlap itself
- confidence: sure

## A partly clipped grip can be mistaken for one blocked by a modal
- where: src/react/dnd/pointerDrag.ts:151 (watchModals)
- scenario: Put a scrollable pane inside a full-viewport board. Scroll so only the edge of a grip remains visible, with its bounding-box center outside the scroller and over the board background. Press on the visible part and move past the threshold. If the board itself is hit at the center and four viewport corners, closedModalAt treats it as a closed-shadow modal backdrop and refuses to start the drag, even though the board is an ordinary ancestor and no dialog is open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: backdrop heuristic samples a clipped bounding-box center
- confidence: sure

## The popover ghost retains closed and removed layers for the duration of the drag
- where: src/react/dnd/overlayMount.ts:272 (respond)
- scenario: In a browser with working popovers, start a drag over an interface that creates and removes manual popovers as successive items are hovered. Each opening adds a DOM element to observed. Closing or removing it calls the normal popover branch of respond, which never prunes observed. Removed subtrees stay reachable and later openings search an ever-growing array until the drag ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: layer pruning runs only in fallback mode
- confidence: sure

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

