## An ordinary unit drop can evict a resident span even when the area check passes

- where: src/layout/grid/admission.ts:144 (fitsCapacity)
- scenario: In a grid with `cols: 2, maxRows: 2`, reserve a unit at column 1, row 1 and let a flowing two-row pane occupy column 0. Drop an ordinary unit before the flowing pane. The projected area is exactly four cells, so admission skips the packing probe. The new unit takes column 0, row 0, and the existing two-row pane has nowhere to go. Admission should preserve the existing pane, as it does when it probes a spanning arrival.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the successful area estimate only checks the incoming pane for a flow span
- confidence: sure

## Compact admission accepts a drop that pushes a resident out of the last row

- where: src/layout/grid/admission.ts:36 (fitsCompactArrival)
- scenario: In a one-column grid with `maxRows: 2` and `compact: 'up'`, put two explicit unit panes in rows 0 and 1. Query `canAccept` for a projected explicit arrival at row 0 ordered before the first pane. The skyline returns true as soon as the arrival fits at the top, even though the second resident now lands beyond the cap. A cell placement trial rejects that same arrival because it removes a visible resident.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early success skips the residents below an explicit arrival
- confidence: sure

## Compact admission ignores an explicit column bound when rows are uncapped

- where: src/layout/grid/admission.ts:127 (fitsCapacity)
- scenario: Call `gridStrategy.canAccept` with `cols: 2, compact: 'up'` and a prospective source whose `placement.cell` is column 2, row 0. It returns true because there is no row cap. Packing always discards that source because its column lies outside the grid. This mismatch occurs with a fixed column count and requires no viewport.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing compact source column check before the unbounded-axis return
- confidence: sure

## An unplaced explicit span can veto a valid cell drop

- where: src/layout/grid/admission.ts:80 (fitsReservation)
- scenario: In a non-compact grid with `cols: 2, maxRows: 2`, put a two-row pane at column 0, row 0. Give the next child a two-column span at column 0, row 1. The second child is unplaced because it collides with the first. An incoming unit at column 1, row 1 fits without removing any resident, but `canAccept` rejects it because the unplaced span still claims that cell in the reservation check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlap check treats every declared cell as a successful reservation
- confidence: sure

## Fit orientation sizes a compact grid from flowing panes that the item cap excludes

- where: src/layout/grid/dims.ts:270 (resolveDims)
- scenario: In a 1000×200 grid with `orientation: 'fit', compact: 'up', maxItems: 2`, put two flowing four-column spans first in child order, then two explicit unit panes at columns 0 and 1 of row 0. Compact packing gives the two available slots to the explicit panes. The fit search instead scores the two flowing spans, picks eight columns, and leaves the actual panes 125 pixels wide. Two columns accommodate the same survivors at 500 pixels each and score higher by the shorter-side rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compact fit scores the count-capped child-order prefix instead of admitted panes
- confidence: sure

## A rejected overlapping span can set the minimum width of a fitted grid

- where: src/layout/grid/dims.ts:202 (fittedCols)
- scenario: With `orientation: 'fit'` in an 800×200 viewport, put a unit pane at column 0, row 0 and then an eight-column span at that same cell. The span loses its reservation at any column count. The fit search nevertheless sets its minimum to eight columns before probing occupancy. The surviving pane gets 100 pixels of width, though one column would fit the same survivor with a larger shorter side.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the fit search lower bound includes rejected explicit reservations
- confidence: sure

## Compact flow admission can make room for an arriving unit by dropping a resident span

- where: src/layout/grid/admission.ts:49 (fitsCompactArrival)
- scenario: In a two-column, two-row compact grid, put an explicit unit in column 0 and a flowing pane whose span is two columns wide. The explicit unit lands in row 0 and the wide pane lands in row 1. Insert a flowing unit before the wide pane in column-major flow, where the first free unit cell is column 0, row 1. Admission returns true based on spare area, but the incoming unit breaks up the only free two-column block. The wide resident disappears despite there being room for the incoming unit beside the explicit pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the unit-arrival shortcut ignores the shapes of trailing flowing residents
- confidence: sure

## Reorder admission can approve moving the dragged pane into overflow

- where: src/layout/grid/admission.ts:137 (fitsCapacity)
- scenario: In a non-compact grid with `cols: 2, maxRows: 2`, place an explicit unit at column 1, row 1 and order a flowing two-row pane before a flowing unit. The two-row pane lands in column 0. Reorder it after the unit and query `canAccept` with its ID and `reorder: true`. The unit now takes column 0, row 0 and the dragged pane no longer fits. Admission returns true because the total area is still four, while layout omits the dragged pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder success short-circuits before verifying the source was packed
- confidence: sure

## Files read

src/layout/grid/admission.ts
src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts

<!-- done: 8 findings, files read: 5 -->
