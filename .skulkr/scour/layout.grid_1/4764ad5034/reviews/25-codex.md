## An unplaceable flowing span can make admission reject a drop that fits
- where: src/layout/grid/admission.ts:66 (fitsCapacity)
- scenario: In a two-column grid with maxRows 2, explicit unit panes occupy (0,0) and (1,1). An existing flowing two-column span cannot occupy either row and is already unplaced. Drop an ordinary one-cell pane into the flow. Admission charges all four cells to the existing panes and refuses the fifth, even though layout skips the wide pane and places the arrival at (1,0).
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: admission charges the area of spans that packing skips
- confidence: sure

## Compact admission without a source counts panes gravity has already pushed out
- where: src/layout/grid/admission.ts:66 (fitsCapacity)
- scenario: In a two-column compact grid with maxRows 1, two explicit unit panes request (0,0). The second is already unplaced because gravity pushes it past the cap. A caller using the documented two-argument canAccept(items, options) hook to check an ordinary arrival gets false for the three items, although the arrival fits at (1,0). The same check with the arrival's sourceId returns true.
- evidence: read
- severity: low
- fix: src/layout/grid/dims.ts
- size: function
- cause: source-less admission sums compact cells without resolving displacement
- confidence: sure

## Compact admission can accept a wide arrival that has no contiguous slot
- where: src/layout/grid/admission.ts:41 (fitsCompactArrival)
- scenario: In a three-column compact grid with maxRows 2, place one explicit unit pane in the middle column and a second explicit unit pane below it. Drag a two-column pane into ordinary flow from another grid. There are four empty cells, so the area check accepts the drag. The middle column is occupied in both rows, so the arrival appears in unplaced after the move and disappears from view.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: the positive area check skips the contiguous-slot decision
- confidence: sure

## Fit orientation scores hypothetical row heights when cell height is fixed
- where: src/layout/grid/dims.ts:212 (fittedCols)
- scenario: Four unit panes, orientation 'fit', cell.h 10, and a 50 by 40 viewport produce two columns because the fit pass scores their hypothetical height as 20, versus 10 in one column. Both layouts actually have a 10-pixel shorter side and both fit. The fit rule breaks that tie in favor of one column.
- evidence: read
- severity: low
- fix: src/layout/grid/dims.ts
- size: function
- cause: scoring assumes height is divided by the row count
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
