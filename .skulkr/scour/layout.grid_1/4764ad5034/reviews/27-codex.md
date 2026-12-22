## A fixed track list can leave a pinned pane unplaced while keeping an unpinned pane
- where: src/layout/grid/cells.ts:153 (reserveCells)
- scenario: Configure two columns with tracks.cols, rows: 2 and maxItems: 2. An unpinned pane claims cell (0, 0) and a pinned flowing pane spans 2×2. Packing reserves a count slot for the pin but first gives the explicit pane the cell that prevents the pinned pane from fitting anywhere. Only the unpinned pane survives, although the pinned pane fits by itself and pins are supposed to win capacity.
- evidence: read
- severity: medium
- fix: src/layout/grid/tiling.ts
- size: function
- cause: pin priority reserves item count without reserving physical capacity
- confidence: sure

## Fit scores rows that fill false never draws
- where: src/layout/grid/dims.ts:212 (fittedCols)
- scenario: Use orientation: 'fit', fill: false and maxRows: 4 with four unit panes in a 600×400 viewport. Fit scores two columns using two rows and chooses them over one column. The actual layout always draws four rows, so both choices have a 100px shorter side and the documented scoring rule's fewest-column tie break should pick one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: candidate score uses occupied rows instead of the configured row count
- confidence: sure

## Even row alignment culls a grid whose reversed tracks fit exactly
- where: src/layout/grid/geometry.ts:72 (alignment)
- scenario: Use one column, two 40px fixed-height rows, gap: -100, align: 'evenly', overflowMode: 'unplaced' and a 100px-tall viewport. The two rows occupy [-60, 40], exactly 100px, so they can fit with zero spacing above and below. The evenly branch returns zero offset when leftover is zero. The prefix check sees the negative top edge and drops the second pane.
- evidence: read
- severity: low
- fix:
- size: line
- cause: exact fit bypasses origin correction for reversed tracks
- confidence: sure

## A collapsed final occupied column removes the gap before an open trailing column
- where: src/layout/grid/axis.ts:106 (listedAxis)
- scenario: In a 300px grid with three columns and a 10px gap, place an open pane in column 0 and a zero-width collapsed pane in column 1, leaving column 2 empty. The axis budgets one gap between the two open tracks, giving them 145px each, but suppresses the gap after column 0 because the occupied prefix ends on the collapsed track. The empty third column starts at x=145 instead of x=155, so a cell hit at x=150 targets the third column even though it should fall in the gap after the first.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: function
- cause: occupied-prefix gap suppression also removes the gap between open tracks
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

<!-- done: 4 findings, files read: 9 -->
