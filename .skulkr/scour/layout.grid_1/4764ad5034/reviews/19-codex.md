## Admission rescans prior reservations for every explicit span
- where: src/layout/grid/dims.ts:124 (requestedArea)
- scenario: Drag a dashboard pane over a bounded non-compact grid containing dozens of disjoint two-cell tiles. The hover capacity check compares each tile with every preceding tile even though none collides. A mixture of explicit units and spans can also repeatedly scan the units. This makes every pointermove quadratic in the resident count where canAccept is required to stay linear.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts
- size: design
- cause: pairwise occupancy checks inside hover admission
- confidence: sure

## Compact admission sorts and reorders the dashboard on every hover
- where: src/layout/grid/admission.ts:24 (fitsCompactArrival)
- scenario: Drag a panel over a dashboard with both dimensions bounded and explicit cells in unsorted child order. Admission sorts all residents by stored cell coordinates before it tests the arrival. In displace mode, previous drops whose cells carry before anchors additionally trigger repeated searches and array splices. The admission work must stay O(items) per pointermove.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: design
- cause: rebuilding compact reservation order on the hover path
- confidence: sure

## A zero-width rail can leave share columns short of the available width
- where: src/layout/grid/axis.ts:267 (heldAxis)
- scenario: In a 100px grid with three share columns and a 10px gap, place an open pane in column 0 and a zero-width collapsed rail in column 1, leaving column 2 empty. Share sizing budgets a 10px gap between the open tracks, making both 45px wide. listedAxis suppresses that gap because the occupied span ends in a shut track, so the full track run ends at 90px. The two share tracks should split all 100px when there is no drawn gap.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: function
- cause: sizing and positioning count different gaps
- confidence: sure

## Compact admission can reject a cell drop that fits the visible fixed-width grid
- where: src/layout/grid/admission.ts:61 (fitsCapacity)
- scenario: A direct layout preview adds a pane with span.cols 2 at cell (1, 1) to a compact grid with cell.w 100, maxCols 3, maxRows 1 and a 200px viewport. The sole resident states cell (2, 0). Actual tiling excludes the off-grid resident, clamps the arriving pane to one column and compacts it to row 0. Preview admission instead models three columns and reserves the resident first, so the unclipped arrival collides with it and the preview is refused.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: compact admission uses the maximum width as the resolved width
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
