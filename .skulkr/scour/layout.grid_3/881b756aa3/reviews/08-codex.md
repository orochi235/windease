## Compact cell hit-testing rejects a vacant drop that gravity can fit
- where: src/layout/grid/strategy.ts:228 (gridStrategy.cellAt)
- scenario: Use a compact two-column grid with a three-row cap and `drop: { cell: true, fit: 'refuse' }`. Put a two-row pane in column 1 at row 0 and a two-column pane at column 0, row 2. Drag another two-row pane over empty column 0, row 1. The hit test rejects the drop because its cursor-anchored rectangle crosses the bottom pane. In the actual compact packing, the arrival lands in column 0 at rows 0–1 and both residents keep their cells. The second overlap check at line 260 also compares against the cursor footprint and would reject this valid trial.
- evidence: read
- severity: medium
- size: function
- cause: overlap checks use the cursor footprint instead of the gravity-settled footprint
- confidence: sure

## A sticky span and its track seam translate by different amounts when tracks run backward
- where: src/layout/grid/sticky.ts:86 (stickCells)
- scenario: Use a resizable scrolling grid with column tracks `[50, 50, 200]`, gap `-80`, and a pane sticky on x that spans the first two columns. Their starts are 0 and -30, so the pane's resting rectangle starts at -30. The pane gets an x inset of 0, while the first column seam computes its inset relative to track start 0. At visible x = 10 the pane translates 40px and the seam translates 10px, shifting the seam 30px relative to the pane it should follow.
- evidence: read
- severity: low
- size: function
- cause: pane stickiness uses its bounding rectangle while seam stickiness uses the indexed track origin
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 2 findings, files read: 6 -->
