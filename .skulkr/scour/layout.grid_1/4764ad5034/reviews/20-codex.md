## Orientation fit sizes the grid for a colliding child instead of its replacement
- where: src/layout/grid/dims.ts:246 (resolveDims)
- scenario: Set maxItems: 2 and orientation: 'fit' in a 400×200 viewport. Give A and B cell (0,0), followed by flowing C. Dimension selection takes A and B, sees only one reachable column, and uses one column. The real reservation rejects B's collision and admits C, leaving A and C in two 400×100 cells. Two columns would place the same survivors in 200×200 cells.
- evidence: read
- severity: medium
- fix: src/layout/grid/tiling.ts
- size: design
- cause: count selection precedes cell feasibility
- confidence: sure

## A bounded grid accepts an incoming span that cannot occupy any free block
- where: src/layout/grid/admission.ts:41 (fitsCompactArrival)
- scenario: Set cols: 2, maxRows: 2 and compact: 'up'. A resident explicitly occupies column 0 with span.rows: 2. Drop a flowing pane with span.cols: 2 into this grid through the ordinary insert path. The two free cells in column 1 give the arrival enough area for canAccept to return true, but neither row has a two-column opening. The drop trial asks canAccept about the resulting children and the landed preview leaves the arrival unplaced. The noncompact area check at line 66 returns the same answer for the same arrangement.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: design
- cause: area treated as proof of contiguous capacity
- confidence: sure

## A collapsed column erases the gap to an open column beyond it
- where: src/layout/grid/axis.ts:106 (listedAxis)
- scenario: In a 400px-wide three-column grid with gap: 10 and drop.cell: true, put an open pane in column 0 and a zero-extent collapsed pane in column 1. Keep column 2 empty. The two open tracks are each allocated 195px after reserving a 10px gap. The occupied-prefix rule removes that gap from the actual axis, so the open third column begins at x=195 instead of x=205. The cell hit-test consequently treats x=200 as column 2, even though the gap should belong to the preceding open column.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: occupied-prefix boundary suppresses a budgeted gap
- confidence: sure

## The item cap prevents reordering a grid that already exceeds it
- where: src/layout/grid/admission.ts:56 (fitsCapacity)
- scenario: Populate a grid with three flowing panes and then set maxItems: 2, leaving two drawn panes and one unplaced. Drag the first drawn pane after the second in the same grid. The insert acceptance call supplies reorder: true and the same three children. The cap rejects the reorder even though both drawn panes would still fit and the operation adds no child. A direct grid layout preview for the same reorder bypasses capacity and draws the swap.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: admission ignores same-parent reorder context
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
