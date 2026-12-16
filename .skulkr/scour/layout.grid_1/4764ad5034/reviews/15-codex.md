## Grid acceptance visits every cell covered by explicit spans on pointermove
- where: src/layout/grid/dims.ts:89 (requestedArea)
- scenario: Hover over a bounded dashboard with an explicitly placed 30-column by 30-row backdrop. Even with just that pane and the arrival, each acceptance check builds and inserts 900 coordinate strings for the backdrop. Keeping the item count fixed and enlarging the span increases work and allocations, violating the O(items) acceptance requirement.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: per-cell collision tracking in the acceptance estimate
- confidence: sure

## Fit orientation excludes useful column counts for spanning items
- where: src/layout/grid/dims.ts:146 (fittedCols)
- scenario: Lay three flowing panes with two-column spans into a 600×200 viewport with fit orientation. The search only considers one through three columns. Two spans cannot fit on any row in the selected three-column grid, leaving three rows of about 67px. Four columns fit all panes in two 100px rows and give a larger shorter cell side.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: fit candidates capped at item count and scored by area alone
- confidence: sure

## Compact packing leaves a slot empty after a pinned span fails
- where: src/layout/grid/cells.ts:115 (reserveCells)
- scenario: In a three-column, two-row compact grid with maxItems 3, give A and B explicit cells at (0,0) and (1,0), then add two flowing pins spanning 3×2 and 3×1. Configure the columns through tracks.cols so rows stays active. A reserves the one initial explicit slot, the 3×2 pin cannot fit, and the 3×1 pin takes row 1. The retry sets the column skyline below that flowing pin and rejects B, even though B fits beside A in row 0 and all three panes fit.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: explicit reservation retry uses the skyline of already-flowed panes
- confidence: sure

## Overlapping tracks turn a zero-extent collapsed span into a visible rail
- where: src/layout/grid/axis.ts:166 (heldTracks)
- scenario: With two columns and gap -10, collapse the only pane, which spans both columns, to extent 0. The calculation gives each column 5px and lays them out at x=0 and x=-5. The collapsed rect is 10px wide and protrudes left. Both tracks should release their width when the policy asks for zero.
- evidence: read
- severity: low
- fix: src/layout/grid/axis.ts
- size: function
- cause: collapse extent assumes track starts increase through a span
- confidence: sure

## A fill grid reports scroll overflow when every cell was rejected
- where: src/layout/grid/geometry.ts:275 (gridGeometry)
- scenario: Give a default-fill grid cols 2, maxRows 1 and a fixed 100px cell height in a 50px-high viewport. Its sole child requests explicit row 1, so the grid places nothing. The fallback row nevertheless reports 50px of bottom overflow. A host sizing scroll content from that result gives the user a scroll range for a grid with no placed panes.
- evidence: read
- severity: low
- fix: src/layout/grid/tiling.ts, src/layout/grid/geometry.ts
- size: function
- cause: fallback row counted as occupied extent
- confidence: sure

## A span resize can shrink when the pointer moves right from the visible handle
- where: src/layout/grid/layout.ts:101 (layoutGrid)
- scenario: In a resizable four-column grid with 20px fixed cell widths and gap -30, start with a single pane spanning the first two columns. Layout draws the handle at x=20, the right edge of the union. Dispatch scores the current span as ending at x=30 and a one-column span at x=20. Moving the pointer right by 1px from the handle shrinks the pane, even though the drawn edge already sits next to the pointer.
- evidence: read
- severity: low
- fix: src/layout/grid/resize.ts
- size: line
- cause: resize snap uses first track start plus union width instead of union end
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
