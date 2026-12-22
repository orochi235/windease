## An incoming pane can make a visible resident disappear from an empty-cell drop
- where: src/layout/grid/strategy.ts:255 (gridStrategy.cellAt)
- scenario: In a two-column grid with overflowMode 'unplaced' and a 100px-high viewport, put a resident with no height floor explicitly in row 1. Drop a pane with minSize.h 60 into an empty cell in row 0. The original two rows fit at 50px each. The trial's 60px floor applies to both rows, so it culls row 1, keeps the arrival, and returns the cell. Count admission allows the drop and the preview also accepts it because it only checks the arrival. The grid should refuse an empty-cell arrival that would evict the visible resident.
- evidence: read
- severity: medium
- size: function
- cause: the drop trial checks only the arriving pane's survival
- confidence: sure

## An overlapping sticky span and its trailing track seam use different anchors
- where: src/layout/grid/sticky.ts:60 (stickCells)
- scenario: Put one x-sticky pane across both columns of a resizable grid with pixel tracks [20, 100] and gap -40, using start alignment. The columns start at 0 and -20, so the pane's rectangle starts at -20 and ends at 80. Its sticky inset is 0, taken from the first column's start, so at the visible origin it shows from 0 to 100. The trailing seam is centered at 80 and its sticky inset keeps it at 80, 20px inside the shown pane. The seam and its pane should travel together with their original offset.
- evidence: read
- severity: medium
- size: function
- cause: the pane inset assumes the leading track start is the span's bounding edge
- confidence: sure

## Grid config diagnostics miss when a fixed cell width overrides orientation
- where: src/layout/grid/strategy.ts:84 (gridStrategy.configConflicts)
- scenario: Configure orientation 'tall' and cell.w 100 without cols or tracks.cols. In a 400px viewport, layout uses four columns from fitCols regardless of the orientation. The diagnostic reports orientation as active even though toggling it has no effect when the grid has a viewport. It should identify the override as it does for explicit column counts.
- evidence: read
- severity: low
- size: line
- cause: the orientation conflict omits viewport-fitted columns
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 3 findings, files read: 6 -->
