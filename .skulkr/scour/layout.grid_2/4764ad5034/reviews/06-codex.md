## A share seam at the occupied edge moves opposite the pointer under between justification
- where: src/layout/grid/seams.ts:278 (draggedTracks)
- scenario: Set three equal share columns, place two one-cell panes, and use `justify: 'between'` in a 300px grid with no base gap. The seam after the second column is at x=350. Drag it 20px left and the second pane shrinks from 100px to 80px, but the distributed gap grows from 100px to 120px and the seam moves right to x=360. Holding the same pointer coordinate causes further shrinking on subsequent moves. The drag must account for the rendered direction and travel.
- evidence: read
- severity: medium
- size: function
- cause: share travel ignores justification
- confidence: sure

## Share seams can resize a locked pane through a distributed gap
- where: src/layout/grid/seams.ts:181 (trackSeams)
- scenario: Use five equal share columns with `justify: 'between'` in a 500px viewport and occupy the first four. Let a resize-locked pane span columns 0–1. A keyboard step shrinking column 3 through the seam between columns 3 and 4 increases the distributed gaps, growing the locked span. The seam's `affects` includes occupants of columns 3 and 4 only, so the host allows the gesture. The locked pane's changed width should suppress the gesture.
- evidence: read
- severity: medium
- size: function
- cause: share seam omits indirectly affected spans
- confidence: sure

## An arrow key cannot cross an infeasible span inside the advertised range
- where: src/layout/grid/resize.ts:164 (dispatchGrid)
- scenario: Use eight columns and two rows, with fixed cells at (1,0) and (4,0), and a three-column blocker at (5,1). Flow A at 1×1, followed by B at 2×2. B fits in columns 2–3. At A's width 2, A takes that opening and B is lost. At width 3, A instead starts at (5,0), leaving B in place. The handle advertises at least width 3 but ArrowRight from 1 always probes 2 then returns to 1. An increment should advance to the next feasible span.
- evidence: read
- severity: medium
- size: function
- cause: keyboard fallback scans toward the current span
- confidence: sure

## Cell targeting accepts a pane whose own height floor will make it disappear
- where: src/layout/grid/strategy.ts:169 (cellAt)
- scenario: Use `cols: 2, maxRows: 2, fill: false, overflowMode: 'unplaced'` in a 200×150 viewport. Put an ordinary pane at (0,1). Drop a pane with a 100px minimum height into (1,1). The current grid draws two 75px rows, so hit-testing accepts that cell. On arrival the floor makes two rows require 200px, and the fitting prefix excludes both bottom-row panes. The cell should be refused before commit.
- evidence: read
- severity: medium
- size: function
- cause: trial geometry skipped for ordinary in-bounds drops
- confidence: sure

## The fast and normal previews disagree on an in-grid cell move
- where: src/layout/grid/strategy.ts:86 (getDropPreview)
- scenario: In a four-column, one-row grid, place A at col 0 with span 2, B at col 1 with span 2, and C at col 2 with span 1. B is already unplaced because it overlaps A. Preview moving C to empty col 3 with `reorder: true`. The fast preview rejects because the area estimate counts five cells, while `layout` with the same preview accepts and places C at col 3. The two preview entry points should answer the same move the same way.
- evidence: read
- severity: medium
- size: function
- cause: reorder capacity check differs by preview path
- confidence: sure

## A stationary span drag keeps growing an auto-sized row span
- where: src/layout/grid/resize.ts:148 (dispatchGrid)
- scenario: Use one column, two ordinary panes, a 300px viewport, and resizable uniform rows with no fixed height or row cap. Drag the first pane's bottom edge from y=150 to y=280. The initial 150px stride selects span 2, making the stride 100px. A subsequent move at the same y selects span 3, making the stride 75px, and the same y then selects span 4. The span should settle for a given pointer coordinate instead of growing with repeated events.
- evidence: read
- severity: medium
- size: function
- cause: pointer quantization uses the stride changed by the previous event
- confidence: sure

## An uncapped auto grid offers less horizontal span reach than the same grid with a cap
- where: src/layout/grid/resize.ts:27 (spanLimits)
- scenario: Use an auto grid with no row cap and two panes, A explicitly at (0,0) and B in flow. The initial grid has two columns. A span of three grows the grid to three columns and wraps B into the next row, preserving both panes. The resize handle in the uncapped grid stops at two, but adding `maxCols: 3` makes the same starting layout give A a maximum of three. Removing the cap should preserve at least that reachable span.
- evidence: read
- severity: medium
- size: function
- cause: automatic growth detection requires a row cap or an explicit column ceiling
- confidence: sure

## Files read

src/layout/grid/reach.ts
src/layout/grid/resize.ts
src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 7 findings, files read: 8 -->
