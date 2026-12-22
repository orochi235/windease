## Compact count limits can give a slot to an unpinned pane over a feasible pin
- where: src/layout/grid/cells.ts:121 (reserveCells)
- scenario: Set tracks.cols to [100,100], rows to 2, maxItems to 2, and compact to 'up'. In child order, pin A at (0,0) with a two-row span, B at (0,1), and C at (1,0). Put an unpinned D at (1,0) after them. B cannot fit below A. The first two pins alone are eligible, so D gets the second slot and the retry is skipped. C fits beside A and should win the slot ahead of D.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: pin shortlist is truncated before testing compact feasibility
- confidence: sure

## Noncompact admission charges a resident span the grid already leaves unplaced
- where: src/layout/grid/admission.ts:66 (fitsCapacity)
- scenario: In a grid with cols: 3 and maxRows: 2, reserve the full middle column with a celled pane and leave a flowing 2×2 pane in child order. The flowing pane cannot fit across either side of the wall and is already unplaced. Dropping a flowing 1×1 pane through an insert target is refused because the area check counts 2 + 4 + 1 cells against 6. Layout of that same prospective list places the incoming pane beside the wall.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: area check counts infeasible flowing spans
- confidence: sure

## Even alignment can cull an overlapping row whose full interval fits exactly
- where: src/layout/grid/geometry.ts:72 (alignment)
- scenario: Use cols: 1, tracks.rows: [10, 40], gap: -20, align: 'evenly', overflowMode: 'unplaced', a 40px-high viewport and two unit panes. The row starts are 0 and -10 and their union is [-10,30]. There is zero space for extra gaps, but shifting the union to [0,40] fits both rows. Even alignment exits before translating the union, so the culler drops the second pane.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: line
- cause: zero slack skips normalization of the leading edge
- confidence: sure

## A compact insert can pass admission with no hole wide enough for the arrival
- where: src/layout/grid/admission.ts:41 (fitsCompactArrival)
- scenario: Set cols: 3, maxRows: 2 and compact: 'up'. An explicit pane occupies both rows of the middle column. Insert a flowing two-column pane without a cell target. Four cells are free, so canAccept returns true, but each free strip is only one column wide. Layout leaves the arrival unplaced and its preview refuses the insert.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts
- size: function
- cause: enough free area is treated as a fitting rectangle
- confidence: sure

## Fixed-width grids can admit inserts using columns the viewport cannot fit
- where: src/layout/grid/admission.ts:57 (fitsCapacity)
- scenario: Set cell.w to 100, maxCols to 3 and maxRows to 1 in a 200px-wide container with two flowing panes. Insert a third unit pane through a normal insert target. Admission uses the configured ceiling of three columns and returns true. The grid fits only two columns and refuses the insert in preview or leaves the appended pane unplaced after commit.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts, src/layout-types.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: admission has no measured column budget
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

<!-- done: 5 findings, files read: 9 -->
