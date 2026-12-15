## A flowing pin loses its capacity slot when gravity is enabled
- where: src/layout/grid/cells.ts:92 (reserveCells)
- scenario: With `cols: 2, maxItems: 1, compact: 'up'`, give A an explicit cell at (0, 0) and pin B, which has no explicit cell. A consumes the only item slot in the compact pass before B can flow, even though B fits. Grid capacity gives the slot to B when gravity is disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compact reservations skip the budget for flowing pins
- confidence: sure

## Pinning dashboard cells can evict a pane from a layout that fits
- where: src/layout/grid/cells.ts:168 (compactCells)
- scenario: In a two-column grid capped at three rows, A and C span two rows from row 0 in columns 0 and 1 respectively. B spans both columns at row 2. Pin A and B. The priority pass lands A, then B across both columns at row 2, then sends C to `unplaced` because column 1's skyline is now at the cap. The documented stated-row order lands A and C before B, fitting all three.
- evidence: read
- severity: medium
- fix: src/layout/grid/tiling.ts
- size: function
- cause: capacity priority changes gravity landing order
- confidence: sure

## Auto-balancing still budgets columns for children excluded by maxItems
- where: src/layout/grid/dims.ts:160 (resolveDims)
- scenario: In a 300px square grid with nine ordinary children and `maxItems: 1`, wide and tall auto-balancing use three columns and the only admitted child is 100px wide. With the same admitted contents, removing the other eight children or selecting fit orientation gives the child the full 300px.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the cap is applied only to the fit orientation's input count
- confidence: sure

## A grid preview silently omits an incoming ordinary insert
- where: src/layout/grid/drop.ts:23 (projectGridDrop)
- scenario: Call the public `gridStrategy.layout` with current children [A], a two-column grid, and `preview: { insertId: 'b', insertItem: { id: 'b' }, insertIndex: 0, cursor: { x: 0, y: 0 } }`. The result marks itself as a preview but shows only A. The same input with a cell inserts B, and `getDropPreview` inserts B for the ordinary drop too. The `LayoutPreview` contract describes an insert even when there is no cell.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: the missing-item branch only inserts cell drops
- confidence: sure

## An exact-fit grid can withhold its last row due to rounding
- where: src/layout/grid/geometry.ts:106 (gridGeometry)
- scenario: Lay out eleven ordinary items in one column with a 100px-high viewport, no gap, and `overflowMode: 'unplaced'`. The eleven fractional heights are computed as `100 / 11`, and the fit check multiplies this rounded value by 11 to get 100.00000000000001px. It withholds the last item despite the grid having no floor or fixed track that requires extra space.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strict comparison of a reconstructed fractional extent
- confidence: sure

## Shared tracks discard the minimum size of a pane that did not collapse
- where: src/layout/grid/geometry.ts:55 (gridGeometry)
- scenario: In a 100×100 two-column scroll grid, an empty container at (0, 0) asks to collapse to 20px and has an 80×80 minimum. Open panels at (1, 0) and (0, 1) keep both tracks open, so the empty container is rendered as a full pane and has no `collapsed` flag. Its minimum is still dropped on both axes, yielding a 50×50 pane with no overflow instead of honoring its minimum while the tracks stay open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: floor filtering uses the collapse request before checking whether its track is held
- confidence: sure

## A spanning collapsed rail can grow beyond its extent when it shares a track with another rail
- where: src/layout/grid/axis.ts:132 (heldTracks)
- scenario: With two columns and a 10px gap, put a 40px collapsed rail across both columns on row 0 and another 40px collapsed rail in column 1 on row 1. Both columns are held. The first rail contributes 15px per column and the second raises column 1 to 40px, giving the spanning rail 65px. Both 40px requests can be honored by shutting column 0 and removing its gap.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent track maxima do not preserve the extent constraints of spans
- confidence: sure

## Combining count and height caps scrambles the unplaced list
- where: src/layout/grid/geometry.ts:77 (gridGeometry)
- scenario: Place children [A, B, C, D] in one column with `maxItems: 3, cell: { h: 60 }, overflowMode: 'unplaced'` and a 100px viewport. The count pass withholds D, then the height pass appends B and C, returning [D, B, C] instead of preserving input order as the grid's unplaced-order test expects.
- evidence: read
- severity: low
- fix:
- size: function
- cause: successive filters append rejected ids independently
- confidence: sure

## The capacity check rejects a usable slot when an incumbent already lost a cell collision
- where: src/layout/grid/dims.ts:181 (fitsCapacity)
- scenario: In a two-column, one-row grid, A and B are both assigned (0, 0), so A is placed, B is already unplaced, and (1, 0) is free. Drag in an ordinary one-cell child C. Packing would keep A, leave B unplaced, and place C at (1, 0), but the hover and drop capacity check counts all three reservations and rejects C. This happens even for 1×1 cells with no packing fragmentation.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: design
- cause: capacity sums incumbent requests even when they duplicate the same cell
- confidence: sure

## Files read

src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts
src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts

<!-- done: 9 findings, files read: 8 -->
