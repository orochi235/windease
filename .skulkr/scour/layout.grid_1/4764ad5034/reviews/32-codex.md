## Inserting a unit pane can evict a resident span even though admission succeeds
- where: src/layout/grid/admission.ts:144 (fitsCapacity)
- scenario: In a three-column grid capped at two rows, reserve (1,1) for an explicit unit pane and let a three-column pane flow into row zero. Insert a unit pane ahead of the flowing pane. Admission counts five cells out of six and returns true. The new pane takes (0,0), leaving neither row with three contiguous cells, so the resident disappears. Admission should refuse the insertion that evicts it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: area shortcut ignores fragmentation introduced ahead of resident spans
- confidence: sure

## Compact admission stops before checking what the arrival pushes past the cap
- where: src/layout/grid/admission.ts:36 (fitsCompactArrival)
- scenario: Call gridStrategy.canAccept with a prospective compact one-column, two-row grid containing an explicit resident with stored row 1 and a two-row span and an explicit arrival with stored row 0 and a unit span. The resident alone compacts to rows 0–1. The fast path accepts as soon as the arrival fits at row 0, but packing the two together leaves the resident unplaced. Admission should preserve the resident, as its packing fallback and bounded cell hit-test do.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: skyline check returns before processing later residents
- confidence: sure

## Overlapping an already unplaced explicit pane can block an empty-cell drop
- where: src/layout/grid/admission.ts:87 (fitsReservation)
- scenario: In a four-column grid, place A at (0,0) spanning two columns, then B at (1,0) spanning two columns. B is unplaced because A owns column 1. An external unit drop at (2,0) passes the empty-cell hit-test, and would reserve column 2 after B fails against A. Admission refuses because it compares the candidate to B's requested rectangle even though B holds no reservation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: requested cells treated as successful reservations
- confidence: sure

## Compact rows that never place can make the grid wider than needed
- where: src/layout/grid/dims.ts:326 (resolveDims)
- scenario: Use a 300 × 300 grid with compact: 'up', orientation: 'fit', and maxRows: 2. Set four unit panes to the same explicit cell (0,0) and add four flowing unit panes. Only two of the explicit panes can place, and all four flowing panes fit beside them in three columns. The initial width charges all eight panes and forces four columns, yielding 75px-wide cells where three columns would fit the same six panes in 100px-wide cells.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: width lower bound counts compact reservations that exceed the row cap
- confidence: sure

## Fit sizes a compact grid around a pane the item cap discards
- where: src/layout/grid/dims.ts:275 (resolveDims)
- scenario: In a 400 × 150 grid with compact: 'up', orientation: 'fit', and maxItems: 2, pass a flowing unit pane, a flowing four-column pane, and then an explicit unit pane at (0,0). Sizing picks five columns so both flowing panes could fit one row. Packing reserves the explicit cell first and fills the last slot with the flowing unit pane, discarding the wide pane. The two placed panes get 80 × 150 cells even though they fit in one row of two 200 × 150 cells.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compact fit scores count-selected items instead of packed survivors
- confidence: sure

## Files read

src/layout/grid/admission.ts
src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts

<!-- done: 5 findings, files read: 5 -->
