## A resize seam can advertise movement it cannot perform
- where: src/layout/grid/seams.ts:181 (seamAt)
- scenario: In a 100px grid with two occupied pixel columns sized 4px and 94px, enable resizing with the default overflow mode. The first seam reports a range of 4px to 6px and renders as a resize handle. Its writable range is 8px to 6px, so every pointer or keyboard action is ignored. The seam should be omitted when no different size can be written.
- evidence: read
- severity: low
- fix: src/layout/grid/seams.ts
- size: function
- cause: seam visibility uses projection limits before enforcing the write minimum
- confidence: sure

## One sticky separator raises the seam through unrelated merged cells
- where: src/layout/grid/sticky.ts:134 (stickCells)
- scenario: In a resizable grid with two pixel columns, put two separate double-sticky cells in the first row and a double-sticky cell spanning both columns in the second. The first row marks the column seam as joined, so the entire seam is raised to depth 5 above the spanning cell at depth 4. The separator shows through the merged cell and can intercept input there. Only the segment between the two separate sticky cells should be raised.
- evidence: read
- severity: medium
- fix: src/layout/grid/sticky.ts, src/layout/grid/seams.ts, src/layout/warp/map-result.ts
- size: design
- cause: per-band adjacency reduced to a seam-wide z-index
- confidence: sure

## A row seam can bypass a visible pane's resize lock
- where: src/layout/grid/seams.ts:36 (visibilityStops)
- scenario: Use a 100×100 viewport, one column, row tracks [90, 20, 80], gap -40, overflowMode 'unplaced', and resizable true. Lock the second pane's resize and give the third pane minSize.w of 160px. The third row fits only while the first track is between 60px and 80px. Both endpoints for the first seam and the initial layout show two rows, so the seam skips intermediate projections and omits the locked second pane from affects. Dragging the seam from y=70 to y=50 writes a first track of 70px, reveals the third row, and widens the locked pane to 160px. The lock should prevent the gesture.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts, src/layout/grid/geometry.ts
- size: design
- cause: equal endpoint counts assumed to imply constant visibility
- confidence: sure

## Grid visibility includes panes in zero-width pixel tracks
- where: src/layout/grid/strategy.ts:110 (gridStrategy.shownChildren)
- scenario: Put two focusable panes in a grid with tracks.cols [0, 100]. Grid layout gives the first pane zero width at every viewport, but shownChildren returns both IDs because both own cells. A headless focus query without a measured viewport uses those IDs and can give focus to the invisible first pane. The grid can exclude that pane using its declared track size.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: function
- cause: reserved cells treated as enterable regardless of track extent
- confidence: sure

## Files read

src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 4 findings, files read: 5 -->
