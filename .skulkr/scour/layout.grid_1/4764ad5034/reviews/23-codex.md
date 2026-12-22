## Area admission rejects an arrival that fits beside an unplaceable resident
- where: src/layout/grid/admission.ts:66 (fitsCapacity)
- scenario: In a non-compact grid with `cols: 3, maxRows: 2`, reserve column 1 with an explicit 1×2 pane. A flowing 2×2 resident is already unplaced because the two remaining columns are separated. Drag in an ordinary 1×1 pane. Admission charges 2 + 4 + 1 cells against six and refuses it. Packing skips the 2×2 block and has room for the arrival at (0, 0), with both existing panes retaining their layout status.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: area charged to a flow span that cannot be packed
- confidence: sure

## A collapsed column removes a gap from positioning while share sizing still reserves it
- where: src/layout/grid/axis.ts:106 (listedAxis)
- scenario: Use three equal share columns, a 10px gap and a 110px viewport. Put an open pane in column 0, a zero-extent collapsed pane in column 1, and leave column 2 empty. The surviving share widths are 50px each because heldAxis budgets one gap. Column 2 starts at x=50 because listedAxis suppresses that gap, so the full track geometry ends at x=100 and a cell drop at x=105 misses. The two open tracks should have one 10px gap and reach x=110.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: function
- cause: gap budgeting and positioning use different boundaries
- confidence: sure

## A single collapsed pane triggers quadratic row fitting with ordinary positive gaps
- where: src/layout/grid/geometry.ts:234 (fitRows)
- scenario: A one-column list with 1,000 panes, fixed 25px cell height, 5px gaps, a 300px viewport and overflowMode 'unplaced' has one zero-height collapsed pane near the top. The full grid fails to fit. Every pane contributes a separate bottom edge, so fitting tries nearly 1,000 prefixes from the bottom up. Each probe traverses the full tiling and rebuilds its retained cells and track geometry. The search should avoid probing every pane edge when only the collapsed track can release height.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: every pane bottom treated as a possible loss of monotonicity
- confidence: sure

## Fit orientation breaks its narrower-grid tie rule when empty rows are retained
- where: src/layout/grid/dims.ts:193 (fittedCols)
- scenario: Lay out four ordinary panes in a 400×200 viewport with orientation 'fit', maxRows 4 and fill false. Scoring chooses two columns because it expects two 100px rows. Layout retains four rows, so both one and two columns yield a 50px shorter side with all four panes placed. The documented fit tie rule chooses the narrower grid, which is one column here.
- evidence: read
- severity: low
- fix:
- size: function
- cause: candidate scoring ignores retained empty rows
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
