## Share seams are offered when neither side can be resized
- where: src/layout/grid/seams.ts:196 (seamAt)
- scenario: In a 150px resizable grid with column tracks [135, { share: 1 }, { share: 4 }], the shares get 3px and 12px. The seam between them advertises a movable range because its projections include 3px through 7px. Every drag and keyboard resize is discarded because its writable range is 8px through 7px. The inert seam should be omitted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: affordance range includes unwritable extents
- confidence: sure

## A projected seam band detaches from a sticky span when tracks overlap in reverse order
- where: src/layout/grid/sticky.ts:144 (stickCells)
- scenario: Put a two-column x-sticky pane over pixel tracks [20, 100] with a -40px gap and project a row seam through those columns with a perspective pass. The pane's flat left edge is -20px, so scrolling the pane to the viewport edge translates both column bands by the same amount. The band starting at x=0 should remain 20px inside the pane. Instead both bands get inset 0 and stick at the same x, compressing the seam relative to the pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: band inset ignores the sticky pane's translation
- confidence: sure

## A vacant-cell drop can displace an occupied cell in a compact grid
- where: src/layout/grid/strategy.ts:165 (gridStrategy.cellAt)
- scenario: Set cols: 2, compact: 'up', and drop: { cell: true, fit: 'refuse' }. Put a one-cell resident at (1, 0) and drag a two-column pane onto the vacant (0, 0). The hit test checks only the origin in compact mode and the trial puts the arrival first in gravity order, pushing the resident down to row 1. The trial accepts because both panes still fit. Vacant-cell mode should refuse the cell target whose span covers the resident.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compact hit test checks the origin instead of the footprint
- confidence: sure

## A separator between frozen cells overlays a spanning frozen pane in another row
- where: src/layout/grid/sticky.ts:135 (stickCells)
- scenario: In a resizable grid with two 80px pixel columns, make the two cells in row 0 sticky on both axes and make a pane spanning both columns in row 1 sticky on both axes. The seam after column 0 needs to sit above the two corner cells at their shared boundary. The joined boundary raises the entire seam to z=5, so the handle also draws and intercepts input through the middle of the z=4 spanning pane. The raised part should be limited to the band where two frozen cells meet.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts, src/layout/warp/map-result.ts
- size: design
- cause: a per-band sticky boundary becomes a whole-seam paint depth
- confidence: sure

## Files read

src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 4 findings, files read: 5 -->
