## Compact capacity accepts an arrival that takes a resident's last row
- where: src/layout/grid/admission.ts:36 (fitsCompactArrival)
- scenario: A compact grid with one column and maxRows: 2 has two unit panes with stated rows 1 and 2, both visible after gravity. Query canAccept with a third, incoming explicit pane at row 0 and its sourceId. The skyline returns true as soon as the incoming pane fits at row 0. Packing pushes the second resident past the row cap. The source-aware capacity check should refuse the eviction.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts
- size: function
- cause: skyline exits before checking residents behind the arrival
- confidence: sure

## A rejected reservation can block a drop into an empty cell
- where: src/layout/grid/admission.ts:103 (fitsReservation)
- scenario: In a three-column grid, resident A reserves column 0 and resident B also starts at column 0 with span.cols: 2. B is already unplaced because A owns column 0. Drop a unit pane into column 1 beside A. The cell is empty in the geometry and packing can place the arrival without removing A, but canAccept refuses because it intersects B's rejected request.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts
- size: function
- cause: overlap check treats rejected requests as reservations
- confidence: sure

## An ordinary insert can fragment the only space for a resident span
- where: src/layout/grid/admission.ts:144 (fitsCapacity)
- scenario: A four-column, one-row grid has a celled pane in column 2 and a flowing two-column pane in columns 0 and 1. Insert a unit pane before the flowing pane. canAccept returns true because the areas total four, but first-fit gives the arrival column 0 and leaves the resident no two contiguous columns. The source-aware query should refuse the eviction. Compact mode gives the same result through fitsCompactArrival's unit-arrival shortcut.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts
- size: function
- cause: unit arrivals bypass resident footprint checks
- confidence: sure

## Fit orientation scores a fixed-height grid using imaginary row heights
- where: src/layout/grid/dims.ts:236 (fittedCols)
- scenario: Lay out six unit children in a 1000 × 200 viewport with orientation: 'fit' and cell.h: 200. The probe scores six columns at about 167 pixels and every smaller count at 100 pixels or less, so it draws six 167 × 200 cells. Five columns give 200 × 200 cells and a better score under the configured height. The height the scorer uses should match the height geometry draws.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: fit scoring assumes every row divides available height
- confidence: sure

## A rejected explicit span can force fit orientation to keep empty columns
- where: src/layout/grid/dims.ts:202 (fittedCols)
- scenario: In a 600 × 300 grid with orientation: 'fit', put A at column 0 with a two-column span, then B at column 1 of the same row with a five-column span. A wins the collision. B is unplaced, yet fittedCols uses its reach as a six-column lower bound, and resolveTiling cannot trim below that bound. The two-column grid for the sole placed pane has a 300-pixel shorter cell side, versus 100 pixels with the four unused columns retained.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/tiling.ts
- size: function
- cause: fit lower bound includes rejected reservations
- confidence: sure

## An uncapped axis bypasses the remaining bound for compact cell arrivals
- where: src/layout/grid/admission.ts:127 (fitsCapacity)
- scenario: In a compact grid configured with maxRows: 1 and automatic columns, a resident reserves column 0 at stated row 0. Query canAccept for an incoming explicit pane at column 0 with stated row 1. The query accepts because the column limit is absent, but gravity always puts the arrival below the single allowed row. Growth in the column count cannot help a pane whose column is reserved explicitly.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts
- size: function
- cause: one unbounded axis disables checks on the other
- confidence: sure

## Files read

src/layout/grid/admission.ts
src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts

<!-- done: 6 findings, files read: 5 -->
