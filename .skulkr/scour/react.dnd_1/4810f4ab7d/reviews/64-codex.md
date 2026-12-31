## Percentage gaps send wrapped drops to the wrong line
- where: src/react/dnd/flowSeams.ts:151 (flowDirection)
- scenario: A 400px-high flow grid uses two columns and row-gap: 10%. Drop just below the first row near its first column. The 40px gap is compared with a 10px threshold, so seamInLines treats the gap as extra spacing and inserts beside a pane in the first row. A drop in the grid gutter should insert at the start of the second row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: percentage gap treated as pixels
- confidence: sure

## Hovering beside a long unwrapped flex row scans it quadratically
- where: src/react/dnd/flowSeams.ts:113 (seamInLines)
- scenario: Hover in the padding of a horizontally scrolling, unwrapped flex drop target with a long list of rendered cards. With no front pane, under is the whole pane list, so each pointer sample scans that same list once per card even though every card already qualifies. The per-card scan is redundant and makes gaps and padding disproportionately expensive to hover.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeated linear membership scan
- confidence: sure

## Side padding in a one-column grid collapses every drop to an endpoint
- where: src/react/dnd/flowSeams.ts:146 (flowDirection)
- scenario: A flow grid has one column, three cards, and right padding. Hover in that padding halfway down the middle card. flowAxis chooses y, but flowDirection still marks the grid as multiline. No pane covers the pointer on x, every pane is to its left, and seamInLines returns the end of the list. Horizontal motion from the middle card into the padding should preserve its vertical insertion seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single-track grid treated as multiline
- confidence: sure

## A pending grip press cancels native drags started by another input
- where: src/react/dnd/pointerDrag.ts:449 (suppressNativeDrag)
- scenario: On a Windows tablet with mouse and pen, hold the pen still on an eligible grip and use the mouse to drag a file from a separate draggable file row in the app. The pen is still below threshold and its window capture listener prevents the mouse's dragstart unconditionally. The file row should be able to start its independent native drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mouse and pen guard skips source matching
- confidence: likely

## A grip slotted into a closed shadow modal can be blocked by a dialog behind it
- where: src/react/dnd/pointerDrag.ts:195 (watchModals)
- scenario: Open a document dialog, then open a second modal inside a custom element's closed shadow root. The front modal contains a slot rendering a light-DOM DragHandle. The grip can receive a press in the front dialog, but its closed slot is absent from assignedSlot and from the external event path. watchModals walks the grip's light-DOM ancestors, fails to find the modal holding it, and treats the already-open document dialog behind it as a blocker at the drag threshold.
- evidence: read
- severity: low
- fix:
- size: design
- cause: modal ownership inferred from externally visible ancestry
- confidence: likely

## A non-quarter turn skews nested drop hit tests while a pane resizes
- where: src/react/dnd/paneGeometry.ts:96 (childPointsIn)
- scenario: A nested drop container sits inside a pane with hints.turn of 45 degrees. A preview changes that pane's width while its height stays fixed. A point on the pane's rotated local horizontal centerline should stay on that centerline as it is mapped from the resting box into the resized drawing. childPointsIn instead scales along the parent's unrotated axes, moving the probe off the centerline and allowing a narrow nested target to be missed or hit from the wrong position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize mapping ignores the pane's rotation basis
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

<!-- done: 6 findings, files read: 11 -->
