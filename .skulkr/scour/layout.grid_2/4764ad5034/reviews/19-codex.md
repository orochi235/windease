## Warped grid row seams freeze segments against sticky rows instead of sticky columns
- where: src/layout/grid/sticky.ts:90 (stickCells)
- scenario: In a warped grid with pixel row tracks and a first-column pane marked sticky x, scroll horizontally. The horizontal row seam's first-column segment scrolls away from the frozen pane because it receives no x inset. Adding a sticky top row instead makes the first-column segment stick vertically even for seams after nonsticky rows, since the segment index is a column index.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-axis bands always indexed through row insets
- confidence: sure

## An overflowing end-aligned seam advertises travel the keyboard cannot reach
- where: src/layout/grid/seams.ts:226 (trackSeams)
- scenario: Place two panes in two 100px columns in a 150px viewport with resizable enabled and justify set to end. The first seam reports valueNow 100 and valueMin 8. Home moves it to x=50, where end alignment takes over and the same seam reports a minimum of 50. Shrinking the first column below 50 cannot move the seam farther left, so the initial keyboard bounds should give 50 as the reachable minimum.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflowing end alignment reports extent bounds while dispatch uses seam position
- confidence: sure

## Grid visibility reports children before it knows how many fixed-width columns fit
- where: src/layout/grid/strategy.ts:88 (gridStrategy.shownChildren)
- scenario: Query shownChildren for four ordinary panes with cell.w set to 100 and maxRows set to 1 before providing a viewport. The fallback tiling reports all four children as focusable. With a 200px viewport only the first two are placed. The optional-viewport visibility query should defer when the viewport determines which children fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport-dependent column count falls back to unmeasured tiling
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

<!-- done: 3 findings, files read: 8 -->
