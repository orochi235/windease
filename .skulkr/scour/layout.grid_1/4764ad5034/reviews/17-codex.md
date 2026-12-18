## Hover admission scans earlier spanning cells for each explicit cell
- where: src/layout/grid/dims.ts:114 (requestedArea)
- scenario: Drag into a dashboard bounded by maxCols and maxRows with one nonoverlapping two-column panel per row. The noncompact canAccept call checks each panel against every earlier span even when there is ample capacity. Pointermove work grows quadratically with the panel count, exceeding the required O(items) budget.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pairwise span collision checks in admission
- confidence: sure

## Compact hover admission sorts residents and repeatedly scans cell anchors
- where: src/layout/grid/cells.ts:205 (orderedCompactCells)
- scenario: Hover an incoming pane over a bounded compact dashboard whose child order differs from its stated cell order. Every canAccept call with the incoming source sorts the residents, then scans and splices the resident list for each stored before anchor under displace. Even without anchors, skyline admission also visits every column in each spanning panel. Admission must stay O(items).
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: design
- cause: full compact ordering and skyline traversal in admission
- confidence: sure

## Fit orientation excludes widths needed by spanning panels
- where: src/layout/grid/dims.ts:172 (fittedCols)
- scenario: Lay two two-column panels into an 800×200 container with orientation 'fit' and no dimension caps. The search stops at two columns, and its tie-break picks one column, clipping both spans to one cell and stacking the panels. Four columns would preserve both spans side by side and give 200×200 cells, twice the shorter side of either candidate tested.
- evidence: read
- severity: low
- fix:
- size: function
- cause: candidate ceiling counts items instead of requested columns
- confidence: sure

## An unplace grid discards overlapping rows that fit after alignment
- where: src/layout/grid/geometry.ts:189 (rowsFit)
- scenario: Use one column, two panels, row tracks [30, 100], gap -60, align 'center', and a viewport 120px high. Plain row bounds are -30 through 70. Centering the 100px union would put both panels inside the viewport, at bounds 10 through 110. The unplaced pass checks the plain leading edge first and discards the second panel before applying alignment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: culling uses pre-alignment bounds
- confidence: sure

## Exact-fit overlapping tracks keep their leading overflow under center and end alignment
- where: src/layout/grid/geometry.ts:64 (alignment)
- scenario: Put two panels in columns with tracks [30, 100], gap -60, a 100px viewport, and justify 'center' or 'end'. The occupied union is 100px wide but starts at -30. Both alignments leave the offset at zero, so the grid clips 30px and leaves 30px empty on the right. Translating by 30px fits the whole union exactly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: origin correction gated on strictly positive slack
- confidence: sure

## Negative gaps make overflow trimming rebuild every prefix of a sparse grid
- where: src/layout/grid/geometry.ts:207 (gridGeometry)
- scenario: Take the sparse dashboard in src/layout/grid/overflow.test.ts with a collapsed rail, an explicit pane at row 10000, 24px fixed row height and a 240px viewport. Give its rows a 4px overlap with gap -4. Applying overflowMode 'unplaced' now measures nearly ten thousand row prefixes, each rebuilding arrays for the held tracks and measuring the overlapping bounds. The same two-pane layout with gap zero uses bounded prefix searches.
- evidence: read
- severity: low
- fix:
- size: design
- cause: decreasing linear prefix search with linear measurement
- confidence: sure

## An already-unplaced wide resident can block a one-cell drop into a compact grid
- where: src/layout/grid/cells.ts:263 (fitsCompactArrival)
- scenario: In a compact grid with cols 2 and maxRows 2, place a two-row explicit panel in the left column and a flowing panel with span.cols 2. The wide resident is already unplaced because it has no free rectangle. Drag a one-cell panel in as an ordinary insert after that resident. Layout would skip the wide resident and put the arrival in the empty right column. Admission instead spends both free cells on the wide resident's area and refuses the drop.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: design
- cause: free area charged to an unplaceable flowing span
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

<!-- done: 7 findings, files read: 8 -->
