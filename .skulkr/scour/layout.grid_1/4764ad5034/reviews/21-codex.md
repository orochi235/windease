## A failed compact pin reservation lets an unpinned pane take a feasible pin's slot
- where: src/layout/grid/cells.ts:121 (reserveCells)
- scenario: Use compact: 'up', tracks.cols: [100, 100], rows: 1 and maxItems: 2. In child order, pin A at (0, 0), B at (0, 1), and C at (1, 0), then add unpinned D at (1, 0). Admission selects A and B as its only eligible pins. A lands, B cannot fit beneath A, and D takes the second slot. C could occupy that slot and should win capacity before D.
- evidence: read
- severity: medium
- size: function
- cause: pin candidates truncated before feasibility is established
- confidence: sure

## One collapsed row can make ordinary pixel culling quadratic
- where: src/layout/grid/geometry.ts:233 (fitRows)
- scenario: Lay out a one-column scrolling list as a grid with fixed 24px cells, a positive gap, overflowMode: 'unplaced', one collapsed child, and a viewport showing about twenty rows. With several hundred populated rows, fitting tries virtually every row bottom above the viewport. Each attempt filters the full tiling and scans the item list again for holds and floors. A single collapse thus makes layout and track-resize probes repeatedly walk the entire list for each discarded row, even when fixed heights make those prefixes monotone.
- evidence: read
- severity: medium
- size: function
- cause: all prefixes remeasured after detecting any collapse
- confidence: sure

## Compact admission accepts a spanning arrival when every free hole is too narrow
- where: src/layout/grid/admission.ts:41 (fitsCompactArrival)
- scenario: Use a compact grid with cols: 3 and maxRows: 2. A resident explicitly at (1, 0) spans both rows. Insert an incoming flowing pane with span.cols: 2 through an order insertion. Admission sees four free slots and accepts. Both free columns are isolated by the resident, so packing puts the incoming pane in unplaced. The insert should be refused when its span has no placement.
- evidence: read
- severity: medium
- size: function
- cause: sufficient free area treated as proof of a contiguous hole
- confidence: sure

## Fit orientation scores rows that a non-filling grid will never draw
- where: src/layout/grid/dims.ts:197 (fittedCols)
- scenario: Lay out eight unit panes in an 800×200 container with orientation: 'fit', maxRows: 4 and fill: false. The scorer chooses eight columns using one 200px row, then layout draws four rows, so the cells are 100×50. A two-column candidate fits all eight panes and has the same actual shorter side of 50px. The fit scorer's stated tie-break selects the narrower grid when candidates reach the same score.
- evidence: read
- severity: low
- size: function
- cause: fit score ignores reserved empty rows
- confidence: sure

## Fixed-cell configuration describes the minimum-size exemption as applying to both axes
- where: src/layout/grid/config.ts:86 (GridConfig.cell)
- scenario: Following the fixed-cell docs, configure cell.w: 100 with overflowMode: 'scroll' and a child with hints.minSize.h: 80 in a 100×40 viewport. Width is fixed, but the remaining height axis still reads the floor and produces an 80px pane with 40px vertical overflow. The config documentation says the floors are ignored and should specify that the exemption is per fixed axis.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: per-axis behavior documented as unconditional
- confidence: sure

## An infeasible flowing pin can exhaust the non-compact pin selection
- where: src/layout/grid/cells.ts:155 (reserveCells)
- scenario: Use tracks.cols: [100, 100], rows: 1 and maxItems: 2. In child order, pin A at (0, 0), pin flowing B with span.cols: 2, pin C at (1, 0), then add unpinned flowing D. The count selection chooses A and B. A occupies column zero, leaving no two-column hole for B. C's valid explicit reservation was skipped because C fell outside the initial selection, and D flows into column one. C should win the remaining slot.
- evidence: read
- severity: medium
- size: function
- cause: flow pins consume the selection budget before packing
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

<!-- done: 6 findings, files read: 9 -->
