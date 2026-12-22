## A row seam stops short when shrinking its row brings the next row into view
- where: src/layout/grid/seams.ts:372 (extentAt)
- scenario: Use a 110px-tall, one-column resizable grid with two occupied 50px pixel rows, gap 40px, and overflowMode 'unplaced'. The second row is initially culled, so the first seam sits at y=50. Drag to y=22. A first row of 22px would put the seam at y=22 with the second row still culled. At the minimum first-row height of 8px, the second row fits, so the seam is drawn halfway into the gap at y=28. The inverse search uses that endpoint to cap upward travel and misses the reachable y=22.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: function
- cause: endpoint-only reach across a row visibility change
- confidence: sure

## A sticky seam loses its offset within a spanning pane when its tracks run backward
- where: src/layout/grid/sticky.ts:86 (stickCells)
- scenario: Use a 200px-wide scrolling resizable grid with pixel columns [40, 100, 400], gap -80, a sticky-x pane spanning the first two columns, and a nonsticky pane in the third column of a different row to provide horizontal scroll. The sticky pane's unscrolled left edge is x=-40, and the first seam center is x=0, 40px inside it. Once both stick, the pane's left edge and the seam center both sit at the visible left edge. The seam should retain its 40px offset within the pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sticky seam offset uses the first track origin instead of the span's leading rendered edge
- confidence: sure

## gridTiling counts rows the supplied viewport cannot display
- where: src/layout/grid/tiling.ts:140 (gridTiling)
- scenario: Pass two ordinary panes, cols 1, cell.h 60, overflowMode 'unplaced', and a 100px-tall viewport. gridTiling reports two rows although layout with the same options and viewport draws one and puts the second pane in unplaced. A host using the documented count to derive the displayed grid's extent reserves 120px for a 60px tiling.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: design
- cause: public count skips viewport-based row fitting
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 3 findings, files read: 6 -->
