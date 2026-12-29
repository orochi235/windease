## Fit-oriented grids can advertise a column span smaller than a valid resize
- where: src/layout/grid/resize.ts:92 (spanLimits.max)
- scenario: In a 600×100 grid with orientation 'fit' and resizable enabled, start with two flowing panes, A spanning four columns and B spanning one. The grid chooses five columns. The resize search stops at five, but setting A's span to six gives a seven-column single row with both panes still placed and A spanning all six requested columns. The handle's maximum and End key should include that reachable span.
- evidence: read
- severity: medium
- size: function
- cause: current fitted width and item count cap the candidate search
- confidence: sure

## Fixed-height row handles snap by the old stride after alignment redistributes the gaps
- where: src/layout/grid/layout.ts:138 (layoutGrid)
- scenario: In a 400px-high, one-column resizable grid with two panes, cell.h 40 and align 'between', the first pane ends at y=40 and the second starts at y=360. Growing the first pane by a row puts its bottom at y=220 after alignment redistributes the gaps. Dragging its handle to y=150 is already closer to the two-row edge (70px) than the one-row edge (110px), but dispatch holds the one-row span until the pointer passes y=220 because it snaps using the original 360px stride.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: function
- cause: fixed cell height is mistaken for a fixed rendered stride
- confidence: sure

## Fitting ordinary overlapping fixed rows scans every rejected prefix
- where: src/layout/grid/geometry.ts:215 (gridGeometry.fitRows)
- scenario: Lay out a 5,000-record list with cols 1, cell.h 26, gap -4, overflowMode 'unplaced' and a 400px viewport. Only 18 rows fit. For each rejected prefix down to 18 rows, the negative-gap path copies and scans all 5,000 reservations and rebuilds a map. That is nearly 25 million reservation visits in one layout before counting the additional measurement passes. For these uniform rows each additional row adds exactly 22px, so the fit is monotone and can be found without scanning every prefix.
- evidence: read
- severity: medium
- size: function
- cause: overlapping uniform rows use the fallback for nonmonotone track geometry
- confidence: sure

## Pixel-capped span handles trial thousands of sizes that cannot fit the viewport
- where: src/layout/grid/resize.ts:97 (spanLimits.max)
- scenario: Lay out ten panes with cols 1, maxRows 5000, cell.h 40, resizable true, overflowMode 'unplaced' and a 400px viewport. Every visible pane already fits in the ten available pixel rows, and no pane can grow without displacing a sibling. The search still starts near 5,000 for each pane and reruns gridGeometry for almost every candidate before concluding there is no handle. The geometry already computes a ten-row pixel ceiling for this uniform fixed-height configuration.
- evidence: read
- severity: medium
- size: function
- cause: exact span probes use the logical row cap and discard the pixel cap
- confidence: sure

## Files read

src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts
src/layout/grid/reach.ts
src/layout/grid/resize.ts
src/layout/grid/room.ts

<!-- done: 4 findings, files read: 7 -->
