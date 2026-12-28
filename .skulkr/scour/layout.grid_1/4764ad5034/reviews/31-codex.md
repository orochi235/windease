## A flowing pin loses its place to an unpinned reservation that fragments its slot
- where: src/layout/grid/cells.ts:187 (reserveCells)
- scenario: With tracks.cols: [100, 100], rows: 1 and maxItems: 2, give the grid a flowing pinned pane spanning both columns, an unpinned unit reserved at (0,0), and a flowing unpinned unit. The explicit unit reserves first, the pin cannot fit, and the flowing unit takes column 1. The pin should win capacity since it fits by itself. The compact branch makes the same count-only reservation for the pin.
- evidence: read
- severity: medium
- size: design
- cause: reserves count budget for flowing pins without preserving a fitting block
- confidence: sure

## An out-of-bounds explicit cell dictates column count in fit orientation
- where: src/layout/grid/dims.ts:202 (fittedCols)
- scenario: Use orientation: 'fit' and maxCols: 4 in a 200×200 container, with one flowing unit pane and an explicit pane at col: 5, row: 0. The explicit pane is unplaced at every allowed width, but its reach forces the search to start at four columns. The one visible pane gets 50px of width instead of the 200px it gets without the unplaceable pane.
- evidence: read
- severity: medium
- fix: src/layout/grid/tiling.ts
- size: function
- cause: includes impossible reservations in the minimum search width
- confidence: sure

## A rejected explicit reservation blocks a drop into a visibly empty cell
- where: src/layout/grid/admission.ts:88 (fitsReservation)
- scenario: In a non-compact three-column grid with maxRows: 1 and cell drops enabled, put a unit pane at (0,0), followed by a two-column pane also at (0,0). The latter collides and reserves nothing. Drop a unit pane at (1,0). The geometry can place it alongside the first pane, but admission rejects the overlap against the unplaced pane's requested span.
- evidence: read
- severity: medium
- size: function
- cause: treats every requested rectangle as a successful reservation
- confidence: sure

## An insert that fits by area can force a placed spanning pane out of the grid
- where: src/layout/grid/admission.ts:135 (fitsCapacity)
- scenario: In a three-column, two-row grid, put an explicit unit at (2,1) and a flowing 2×2 pane in columns 0–1. Insert a flowing unit ahead of the 2×2 pane. The total area is six cells, so admission accepts. The new unit takes (0,0), leaving no 2×2 hole, and preview can accept because the arrival is placed. The arrival should be refused to preserve the resident. With compact enabled, the unit-arrival shortcut also accepts before checking the later spanning resident.
- evidence: read
- severity: medium
- size: function
- cause: area shortcut ignores fragmentation of later residents
- confidence: sure

## Files read

src/layout/grid/admission.ts
src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts

<!-- done: 4 findings, files read: 5 -->
