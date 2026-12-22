## Fit orientation scores rows that the configured grid will never use
- where: src/layout/grid/dims.ts:197 (fittedCols)
- scenario: Two 1×1 items in a 200×100 viewport with orientation: 'fit', maxRows: 2 and fill: false score 50 at one column and 100 at two columns. The rendered grid always has two rows, so both candidates actually score 50 and the documented fewer-column tiebreak should choose one. The chosen two-column grid draws two short cells side by side and leaves the entire second row empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scoring uses packed row count instead of the fixed rendered row count
- confidence: sure

## An unpinned compact pane can take the slot of a feasible pinned pane
- where: src/layout/grid/cells.ts:124 (reserveCells)
- scenario: Configure compact: 'up', tracks.cols: [100, 100, 100], rows: 1, maxItems: 2. In child order, pin A and B at (0,0), pin C at (1,0), and leave D at (2,0) unpinned. The first pass excludes C, places A, skips B because it cannot land, and places D. The retry is skipped once the cap is reached. A and C could both fit, so C should win the slot over D.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin candidates are truncated before their feasibility is known
- confidence: sure

## Between alignment can cull overlapping rows that fit in the viewport
- where: src/layout/grid/geometry.ts:102 (alignment)
- scenario: Place three items in one column with pixel row tracks [10, 40, 100], gap: -50, align: 'between', overflowMode: 'unplaced', and a 100px-high viewport. The pitch adjustment grows each gap by 25px to place the last row's end at 100px, but the middle row starts at -15px, so pixel fitting drops the third item. Growing each gap by 10px and offsetting the rows by 30px yields origins [30, 0, 0] and a union of [0, 100], keeping all three rows with both outer edges flush.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: signed-gap distribution fits the far edge without accounting for the near edge
- confidence: sure

## Files read

src/layout/grid/admission.ts
src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts
src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts

<!-- done: 3 findings, files read: 9 -->
