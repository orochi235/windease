## Bounded grid admission scans span pairs on every pointermove
- where: src/layout/grid/strategy.ts:83 (gridStrategy.canAccept)
- scenario: Hover a dashboard with both dimension caps and many nonoverlapping explicitly celled tiles that each span two columns. Every prospective check calls fitsCapacity, and requestedArea compares each tile to all previously claimed spans. Compact admission also sorts explicit tiles before checking the source. Both exceed the required O(items) pointermove budget.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/cells.ts
- size: design
- cause: admission runs overlap and packing-order work in the hover hook
- confidence: sure

## The last row's span handle accepts keyboard growth but cannot grow by dragging
- where: src/layout/grid/resize.ts:174 (dispatchGrid)
- scenario: In a resizable one-column grid 200px high with two ordinary panes and no fixed row height, the bottom pane can grow from one row to two without displacing the other pane. With either span its trailing edge stays at y=200 because the rows divide the frame. The drag loop ties every candidate with the current span and never writes, even when dragged past the frame. The arrow key changes the span on the same handle.
- evidence: read
- severity: medium
- fix: src/layout/grid/layout.ts
- size: design
- cause: pointer snapping assumes distinct span values move the trailing edge
- confidence: sure

## Fitted-grid span bounds omit columns the resize itself would create
- where: src/layout/grid/resize.ts:81 (spanLimits.max)
- scenario: Use orientation 'fit' with four ordinary panes in a 400×300 frame. The grid starts at 2×2. Giving the first pane a three-column span makes three columns the best fit and still places every pane in two rows. The fast bound caps the handle at the current two columns, so a drag to the right edge or End can only choose span 2 on the initial layout.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fast reach freezes the fitted column count
- confidence: sure

## Strict cell drops reject spans that can fit after the destination grows
- where: src/layout/grid/strategy.ts:153 (gridStrategy.cellAt)
- scenario: Use maxCols: 3, fixed 100px row height, and two residents at cells (0,0) and (1,2). The grid draws two columns and row 1 is empty. Drop an incoming three-column pane at (0,1) with fit: 'refuse'. The check clips to the current two columns and refuses. Reserving that explicit cell would grow the grid to three columns and fit the entire pane with both residents.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: strict fit compares against pre-drop dimensions
- confidence: sure

## Resizing a tracked row can change the size of a resize-locked pane
- where: src/layout/grid/seams.ts:191 (trackSeams)
- scenario: In a 100px-high unplaced grid with two columns, set row tracks to [60, { share: 1 }, 30]. A locked pane spans rows 0 and 1 in column 0, a pane in row 0 column 1 has a 20px minimum height, and another pane occupies row 2. Row 2 is initially culled. The seam after row 0 treats the locked pane's two-row extent as a constant 100px in its projection, so the host permits the drag. Shrinking row 0 to 45px restores row 2 and reduces the locked pane's height to 70px.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: design
- cause: affected panes are computed with the culled row count frozen
- confidence: sure

## An unused share column disables resize between end-aligned pixel columns
- where: src/layout/grid/seams.ts:63 (seamAt)
- scenario: In a 500px-wide resizable grid with cols: 3, justify: 'end', tracks.cols: [100, 100], and two unit panes, the empty last column takes an implicit share. The occupied pixel columns end at x=500. The share count prevents the internal seam from resizing the second pixel column, as it would with just two columns. Resizing the first column keeps the seam at x=400 throughout the computed range, so the seam disappears even though changing the second column would move it.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: end-alignment branch counts shares outside the occupied grid
- confidence: sure

## Shrinking an overlapping row track can cull the row below it
- where: src/layout/grid/seams.ts:70 (seamAt)
- scenario: Use two 60px pixel rows in a 100px-high grid with gap: -50 and overflowMode: 'unplaced'. Both rows initially fit at y=0 and y=10. The first seam allows the first row to shrink to 40px. That puts the second row at y=-10, so the committed layout culls it even though the seam projected both rows throughout the move. A bound based on the surviving rows would stop the first row at 50px.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: design
- cause: track limits ignore the leading edge of overlapping rows
- confidence: sure

## Grid config diagnostics flag a capacity conflict that layout accepts
- where: src/layout/grid/strategy.ts:76 (gridStrategy.configConflicts)
- scenario: Configure tracks.cols: [100, 100], maxCols: 4 and maxItems: 4. The track list establishes the two-column count, so readDims ignores maxCols and applies maxItems normally. Config validation still traces that maxCols and maxItems are mutually exclusive, contradicting the active configuration.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: config conflict rules omit column counts implied by tracks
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

<!-- done: 8 findings, files read: 8 -->
