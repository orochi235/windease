## A narrow collapsed span grows wider than its requested extent with overlapping tracks
- where: src/layout/grid/axis.ts:166 (heldTracks)
- scenario: A collapsed cell spanning two columns asks for a 4px rail in a grid with gap -20. The held tracks each get 12px and their starts are 8px apart in reverse order, making the enclosing span 20px wide instead of 4px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse sizing assumes forward track starts
- confidence: sure

## Grid acceptance walks every cell in an explicitly placed span on pointermove
- where: src/layout/grid/dims.ts:106 (requestedArea)
- scenario: In a capped spreadsheet grid, one explicitly placed item spanning 30 columns by 100 rows causes each capacity check to allocate and look up 3,000 cell keys. Work grows with span area even when the item count is fixed, exceeding the O(items) pointermove contract.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: capacity check enumerates occupied coordinates
- confidence: sure

## Fit orientation cannot choose enough columns for spanning items
- where: src/layout/grid/dims.ts:146 (fittedCols)
- scenario: Put two flowing items with span.cols = 2 into an uncapped 600×150 grid with orientation 'fit'. Only one and two columns are considered, and both give 75px as the shorter cell side. The tie selects one column and clips both spans to one column. A four-column grid would preserve both spans and give 150×150 cells.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: candidate column count capped at item count
- confidence: sure

## Compact grids give a later pin the last item slot based on its row
- where: src/layout/grid/cells.ts:192 (compactCells)
- scenario: In a two-column compact grid with maxItems: 1, pin the first child at index 0 with an explicit cell at column 0, row 5, and the second at index 1 with a cell at column 1, row 0. Their claims do not collide. The compact pass admits the later pin because its stated row sorts first. The count cap should admit the earlier pin and let gravity choose where it lands.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gravity order determines admission among pins
- confidence: sure

## Center alignment ignores the leading edge of overlapping tracks
- where: src/layout/grid/geometry.ts:57 (alignment)
- scenario: Put one item on each of two pixel columns sized 30px and 100px, in a 200px container with gap -60 and justify 'center'. Their combined bounds before alignment are -30 through 70. The 65px offset places the bounds at 35 through 135, leaving margins of 35px and 65px. Centering should leave 50px at each edge. The same calculation serves row alignment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: trailing coordinate used as occupied extent
- confidence: sure

## A small negative gap makes sparse row clipping quadratic
- where: src/layout/grid/geometry.ts:165 (gridGeometry)
- scenario: Take the sparse case in src/layout/grid/overflow.test.ts with a 24px collapsed rail and a fixed-height cell at row 10000 in a 240px viewport. Add a -1px gap for a one-pixel overlap. The negative-gap branch measures every prefix down to the visible rows. Each measurement rebuilds and scans the held-track axis, so layout performs tens of millions of track operations to place the one visible item.
- evidence: read
- severity: low
- fix:
- size: design
- cause: rebuilding every row prefix for negative gaps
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
