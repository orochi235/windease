## Fit orientation never tries enough columns for wide spans
- where: src/layout/grid/dims.ts:172 (fittedCols)
- scenario: Two flowing panes each span two columns in a 400×100 viewport with orientation 'fit'. The search ends at two columns and gives each pane a 50px-high row. Four columns would put both panes on one row and raise the shorter cell side from 50px to 100px, the score the search explicitly maximizes.
- evidence: read
- severity: medium
- size: function
- cause: upper search bound uses item count instead of the widths requested by the items
- confidence: sure

## Bounded grid admission compares every explicit span against earlier spans
- where: src/layout/grid/dims.ts:110 (requestedArea)
- scenario: Hover an incoming dashboard tile over a grid with maxCols 20 and maxRows 20 containing 100 disjoint explicit 2×2 tiles. The non-compact admission check runs roughly 5,000 overlap checks per pointermove. Increasing the number of explicit spans makes the work quadratic, violating the O(items) admission bound.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/strategy.ts
- size: design
- cause: per-span scan of prior reservations on the hover path
- confidence: sure

## Compact admission sorts explicit children on every pointermove
- where: src/layout/grid/cells.ts:250 (fitsCompactArrival)
- scenario: Hover a tile over a capped compact dashboard whose stored cell rows are in arbitrary child order after edits. Admission sorts the full set of explicit children on each pointermove. With displacement enabled, saved before anchors add repeated scans and splices, making that case quadratic.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts, src/layout/grid/dims.ts, src/layout/grid/strategy.ts
- size: design
- cause: reconstructing compact reservation order in canAccept
- confidence: sure

## Compact admission denies an arrival that fits beside a fragmented resident
- where: src/layout/grid/cells.ts:265 (fitsCompactArrival)
- scenario: A compact grid with cols 3 and maxRows 2 has a celled two-row pane in its middle column and a flowing 2×2 pane. The 2×2 pane is already unplaced because each side has only one free column. A flowing 1×1 arrival fits on either side, but admission deducts all four free cells for the 2×2 pane and rejects the arrival before layout can place it.
- evidence: read
- severity: medium
- size: function
- cause: admission deducts area for a flowing pane that cannot be packed
- confidence: sure

## Colliding explicit cells widen a grid whose columns are uncapped
- where: src/layout/grid/dims.ts:98 (requestedArea)
- scenario: Set rows to 1 and put four panes at explicit cell (0, 0), as can happen when restoring dashboard panes with conflicting coordinates. Only the first pane can reserve the cell. Since no column cap exists, requestedArea still counts all four panes, derives four columns, and gives the surviving pane a quarter of the viewport. Counting the reservation that actually survives would leave one column.
- evidence: read
- severity: medium
- size: function
- cause: explicit collision accounting requires both dimensions to be capped
- confidence: sure

## Row culling runs before alignment can bring overlapping rows into view
- where: src/layout/grid/geometry.ts:189 (rowsFit)
- scenario: In a 120px-high single-column grid, use pixel row tracks [30, 100], gap -60, align 'center', and overflowMode 'unplaced'. Before alignment the two rows cover [-30, 70]. Centering that 100px union fits both rows at [10, 110], as it does in scroll mode. Unplaced mode tests the unaligned leading edge, drops the second row, and centers the first by itself.
- evidence: read
- severity: medium
- size: function
- cause: prefix fitting measures the unaligned axis
- confidence: sure

## Justifying around a shut column applies the same leftover width twice
- where: src/layout/grid/geometry.ts:60 (alignment)
- scenario: In a 300px-wide grid with four 50px pixel columns, gap 10 and justify 'between', place open panes in columns 0 and 1, a zero-extent collapsed pane in column 2, and leave column 3 empty. The occupied prefix ends at x=120 before alignment and counts one adjustable gap. Drawing applies the resulting 180px increase both before column 1 and after it, so the shut pane moves to x=480 and the second open pane ends at x=290. The two occupied open columns should span the viewport with the shut pane consuming no extra gap.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts, src/layout/grid/axis.ts
- size: function
- cause: measuring the occupied prefix includes a trailing gap that activeGaps excludes
- confidence: sure

## A sparse grid with overlapping rows retries every row prefix
- where: src/layout/grid/geometry.ts:208 (gridGeometry)
- scenario: Take the sparse collapse case from the overflow tests, with a 24px collapsed rail and a fixed-height pane at row 10000, and give the grid a -2px gap for overlapping rows. On a 240px-high viewport in unplaced mode the layout walks almost 10000 prefixes. Each prefix rebuilds held row arrays and sizes for all its rows, making the layout quadratic in the distant row index despite having only two panes.
- evidence: read
- severity: medium
- size: function
- cause: one-row prefix retries rebuild dense track geometry after each miss
- confidence: sure

## The column-flow option tells users to set a row cap the grid ignores
- where: src/layout/grid/config.ts:49 (GridConfig.flow)
- scenario: Following the option comment, configure flow 'column' with cols 3 and rows 2 to fill down two slots before moving right. readDims discards rows whenever cols is set. Four ordinary panes therefore stack in the first column. With explicit cols, maxRows is the option that makes column flow wrap.
- evidence: read
- severity: low
- size: line
- cause: the option comment omits the cols precedence rule
- confidence: sure

## Files read

src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts
src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts

<!-- done: 9 findings, files read: 8 -->
