## Mixed-unit CSS gaps resolve as zero when choosing a drop seam
- where: src/react/dnd/flowSeams.ts:199 (flowDirection)
- scenario: A wrapping CSS grid with a 400px content height, two 100px rows and `row-gap: calc(10px + 5%)` has a 30px gutter. At 5px into that gutter and beside the first pane in the upper row, seamInLines assigns the seam beside that upper pane because parseFloat on the computed calc expression falls back to zero. The gutter should give the seam before the next row.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unresolved CSS length-percentage treated as zero
- confidence: sure

## A spanning grid pane lets a drop in one gutter select a later row
- where: src/react/dnd/flowSeams.ts:121 (seamInLines)
- scenario: In a three-column, three-row grid with 100px tracks and a 20px row gap, put a pane at column 1 of row 1, then a pane at column 2 spanning rows 2 and 3, a pane at column 3 of row 2, and a pane at column 1 of row 3. At y=110 in the first row gutter, the nearest next pane is the spanning pane. firstOnLine also considers the row-3 pane because it overlaps the spanning pane and has a lower x, so the result inserts before row 3 instead of before row 2.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: span treated as the cross extent of a single line
- confidence: sure

## Grid insertion can choose the wrong side of an obliquely rotated pane
- where: src/react/dnd/flowSeams.ts:169 (seamInLines)
- scenario: Rotate a row-flow placed grid by 45 degrees. On a 100px square pane, hover at pane-local (25, 10) while dragging another pane. This point is in the pane's left half, but its screen x is greater than the screen x of the pane center because rotation makes screen x proportional to local x minus local y. The seam goes after the pane instead of before it. The quarter-turn special case in useDropIntentTarget does not apply.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: screen-space midpoint used for a layout-space decision
- confidence: sure

## A pending touch hold prevents mouse text selection outside the grip
- where: src/react/dnd/pointerDrag.ts:466 (trackPress)
- scenario: On a touchscreen laptop, hold a finger on a touchScroll='hold' grip and start selecting prose elsewhere with the mouse during the hold delay. The pending press still qualifies to start a drag, so its window-level selectstart listener prevents the unrelated selection. The listener should suppress selection associated with the grip gesture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection guard ignores event origin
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
