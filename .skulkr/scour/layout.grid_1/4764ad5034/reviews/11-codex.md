## Hover acceptance enumerates every cell in explicit spans
- where: src/layout/grid/dims.ts:104 (requestedArea)
- scenario: Drag onto a grid capped at 24 columns and 40 rows with one explicitly positioned dashboard pane spanning 24 columns and 30 rows. Each acceptance check builds and inserts 720 coordinate strings for that pane alone. The hover gate must run in O(items), independent of pane area.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: cell-by-cell collision check in the hover approximation
- confidence: sure

## Fit orientation picks smaller cells when spans fragment a row
- where: src/layout/grid/dims.ts:147 (fittedCols)
- scenario: In a 400×300 viewport with orientation 'fit', four flowing panes each span two columns. The area estimate predicts three rows at three columns and ties that candidate with four columns, so it picks three. The actual packing has four rows at three columns, with 75px as the shorter cell side. Four columns pack into two rows and give a 100px shorter side.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/tiling.ts
- size: design
- cause: scoring area-derived rows instead of packed rows
- confidence: sure

## An overlapping span can turn a zero-extent collapse into a visible pane
- where: src/layout/grid/axis.ts:166 (heldTracks)
- scenario: In a three-column grid with gap -20, an empty pane occupying columns 0 and 1 asks to collapse to extent 0, and an open pane occupies column 2 in the same row. The column hold divides 20px between the first two columns to offset the negative gap, leaving 10px tracks at x=0 and x=-10. The drawn span covers 20px and counts as leading overflow, although the policy asked it to take no width.
- evidence: read
- severity: medium
- fix: src/layout/grid/axis.ts
- size: function
- cause: collapse uses signed track arithmetic for a span measured by its outer bounds
- confidence: sure

## Unplaced mode keeps rows that extend above the viewport
- where: src/layout/grid/geometry.ts:149 (gridGeometry)
- scenario: Give two panes one column, pixel row tracks [30, 100], a -60px gap, a 100px-high viewport, and overflowMode 'unplaced'. The second row starts at -30 and ends at 70. The row-fit test only checks the far edge and accepts both rows. The second pane is placed above the viewport and layout reports top overflow even though the first row alone fits and unplaced mode should withhold the second.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: function
- cause: row culling ignores the leading bound
- confidence: sure

## Overlapping pixel rows make sparse-grid culling scan quadratic in row count
- where: src/layout/grid/geometry.ts:164 (gridGeometry)
- scenario: Take the supported sparse-grid case from overflow.test.ts with an explicit pane at row 10000, use cell.h 24, gap -1, and retain the 240px viewport and 'unplaced' mode. With the test's collapsed rail at row 0, each descending prefix rebuilds the held-axis arrays and then scans its row bounds. Almost 10000 prefixes are measured to keep about ten rows, doing tens of millions of track visits on one layout.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts, src/layout/grid/axis.ts
- size: design
- cause: rebuilding and rescanning every negative-gap prefix
- confidence: sure

## Exact-fit fractional rows can be visible but refuse cell drops
- where: src/layout/grid/geometry.ts:214 (gridGeometry)
- scenario: Use two columns, five ordinary panes, a fixed row height of 26.69px, an 80.07px-high viewport, and overflowMode 'unplaced'. Layout draws all three rows using its fit tolerance. The independently computed pixel row cap floors 80.07 / 26.69 to 2, so cellAt refuses an incoming pane over the empty second column of the visible third row even though it fits.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: line
- cause: pixel row cap uses a stricter rounding rule than layout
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

<!-- done: 6 findings, files read: 8 -->
