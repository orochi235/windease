## Percentage CSS gaps can select the wrong insertion seam
- where: src/react/dnd/flowSeams.ts:151 (flowDirection)
- scenario: A 400px-high flow grid has two 100px rows, two 150px columns and `row-gap: 10%`. With rows at y=0 and y=140, aim at x=30, y=110. The actual 40px gutter should select the seam before the second row. The code treats the computed `10%` as 10px, picks the nearer first row, and selects the seam before its first pane.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: CSS percentage parsed as a pixel length
- confidence: sure

## A grip slotted into a closed-shadow modal can be mistaken for a grip behind it
- where: src/react/dnd/pointerDrag.ts:218 (watchModals)
- scenario: A web component opens a dialog in its closed shadow root and renders its light-DOM DragHandle through a slot inside the dialog. The grip receives pointerdown normally. Its closed slot is hidden from assignedSlot and the outside event path, so the root is absent from the known shadows. The document retargets the backdrop at all four corners to the same host that contains the grip. The heuristic then refuses the drag at the threshold even though the grip is inside the open modal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closed-root backdrop heuristic cannot distinguish slotted modal content
- confidence: likely

## A spanning grid pane hides the row gutter in adjacent columns
- where: src/react/dnd/flowSeams.ts:96 (seamInLines)
- scenario: A two-column CSS grid has 100px rows and a 20px row gap. Pane A spans both rows in the first column. Panes B and C occupy the first and second rows of the second column. At x=125, y=105 in that column's gutter, only A overlaps the cursor on the cross axis. The search therefore skips gutter handling and picks B as nearer than C. Its midpoint then gives the seam before B, although the gutter should give the seam before C.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-axis span suppresses gutter detection across other columns
- confidence: sure

## The fallback drag ghost drifts under CSS zoom without a transformed ancestor
- where: src/react/dnd/overlayMount.ts:57 (alignFallback)
- scenario: An app applies `zoom: 0.8` to its body, and the overlay uses its fallback because the browser has no popover API. A cursor sampled at x=400 is passed to the ghost as a 400px CSS offset, which the body's effective zoom draws around x=320. CSS zoom does not establish a fixed containing block, so the alignment function returns before it can measure and compensate for that scale.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed containing block used as the sole test for coordinate scaling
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
