## An end-aligned column span can shrink with the keyboard but cannot shrink by dragging
- where: src/layout/grid/layout.ts:111 (layoutGrid)
- scenario: In a 300px-wide grid with `cols: 3`, `cell: { w: 80 }`, `justify: 'end'`, and `resizable: true`, put one pane across all three columns. Its horizontal handle advertises spans 1–3. Every candidate span ends at x=300 because alignment shifts the occupied columns to the right. Dragging left cannot shrink it because dispatch compares those identical right edges and keeps the current span on a tie. The pointer should be able to shrink the span the handle advertises, as it can for a row span with a stationary trailing edge.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: function
- cause: absence of press-relative snapping for a stationary column edge
- confidence: sure

## A direct grid reorder preview keeps the source at its old index
- where: src/layout/grid/drop.ts:27 (projectGridDrop)
- scenario: Call `gridStrategy.layout` directly with a two-column grid, flowing items `[a,b]`, and a preview with `insertId: 'b'`, `insertIndex: 0` and no cell. The preview is accepted but shows `a` on the left and `b` on the right. It should show the same move to index 0 as a drop would commit. Direct grid previews already use the index for incoming panes, as exercised in src/layout/grid/cell.test.ts.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: function
- cause: presence of the source is treated as proof the input was already reordered
- confidence: sure

## A small negative gap makes row culling scan and rebuild every rejected prefix
- where: src/layout/grid/geometry.ts:215 (fitRows)
- scenario: Use a 240px-high unplaced grid with 24px cell heights, a 24px first row track, `gap: -2`, and a pane at explicit row 10000. A sparse row at this distance is already exercised in src/layout/grid/overflow.test.ts. The negative gap switches fitting to a descending scan of roughly ten thousand prefixes. The row-track path slices and sizes the whole prefix and computes its bounds on every attempt, visiting roughly 50 million track positions per pass through each of those operations, although these tracks still advance by 22px and only the first ten fit. Resizing or repeatedly laying out the viewport can stall.
- evidence: read
- severity: medium
- fix: src/layout/grid/axis.ts
- size: function
- cause: sign of the gap alone selects exhaustive full-prefix remeasurement
- confidence: sure

## Fractional pixel tracks can block a resize that leaves a locked sibling the same size
- where: src/layout/grid/resize.ts:72 (spanLimits.settled)
- scenario: In a 200px-high grid with two columns, `tracks.rows: [24.1, 24.1]` and `align: 'center'`, put two flowing panes in the first row and lock the second pane's resize. Widening the first pane to two columns should move the locked pane from row 0 to row 1 at the same width and the same declared 24.1px height. Subtraction of the track edges at the two centered positions yields 24.10000000000001 and 24.099999999999994. The exact comparison treats this as a real size change and suppresses the first pane's horizontal handle.
- evidence: read
- severity: low
- fix: src/layout/grid/axis.ts
- size: line
- cause: exact comparison of pixel lengths derived from different origins
- confidence: sure

## Files read

src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts
src/layout/grid/reach.ts
src/layout/grid/resize.ts
src/layout/grid/room.ts

<!-- done: 4 findings, files read: 7 -->
