## Calculated CSS gaps send between-row drops to the wrong insertion seam
- where: src/react/dnd/flowSeams.ts:198 (flowDirection)
- scenario: A wrapping flex row uses `row-gap: calc(12px + 2%)` and has three panes on its first line. Drop a pane in the actual gap, just below the last pane on that first line and on the last pane's leading half. The computed gap still contains a percentage, so parsing the string yields zero. The drop goes before the last pane on the first line instead of before the first pane on the following line.
- evidence: read
- severity: medium
- fix: src/react/dnd/flowSeams.ts
- size: function
- cause: computed length-percentage parsed as a plain number
- confidence: sure

## Placed one-column grids use horizontal midpoints to reorder a vertical list
- where: src/react/dnd/flowSeams.ts:169 (seamInLines)
- scenario: With the built-in `gridStrategy` configured with `cols: 1` and ordinary row flow, drag a different pane over the top-right and bottom-left of a middle cell with stacking and splitting disabled. The top-right chooses after the cell and the bottom-left chooses before it. Moving vertically down the column should pass from before to after each cell, as it does in a one-column CSS grid.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: placed-grid flow axis ignores the occupied track count
- confidence: sure

## Obliquely rotated placed grids choose insertion sides in screen coordinates
- where: src/react/dnd/flowSeams.ts:169 (seamInLines)
- scenario: Rotate a placed two-column grid 45 degrees with CSS and drag over the interior of a square pane, with stacking and splitting disabled. A point slightly to the pane's local right but toward its local bottom is left of the pane's screen-space bounding-box midpoint. The grid chooses before the pane despite the pointer being in its trailing half. The same local point in the unrotated grid chooses after it.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/react/dnd/flowSeams.ts
- size: function
- cause: screen-space axis-aligned boxes drive seams under an oblique affine transform
- confidence: sure

## Replacing an icon in a boxless handle kills a pending drag
- where: src/react/dnd/pointerDrag.ts:121 (gripShows)
- scenario: Use a `DragHandle` with `display: contents` and `touchScroll={true}`, and replace its SVG icon with a different SVG when the mouse button goes down to show a pressed state. Move past the threshold. The old icon is disconnected, so the current path falls back to the grip. The grip has no box and the fallback only accepts rendered text, so the drag is refused even though a visible replacement icon still renders in the same grip.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: boxless grip fallback overlooks replacement element boxes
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
