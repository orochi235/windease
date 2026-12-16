## Compact grids discard a flowing pin before an unpinned cell at the item cap
- where: src/layout/grid/cells.ts:98 (reserveCells)
- scenario: With `cols: 2, maxItems: 1, compact: 'up'`, give one child a pin and no cell and give another child cell (1,0). Both have room, but the unpinned child uses the entire count budget in the compact pass and the pinned child goes unplaced. Pinned children should have first claim on the count budget, as they do without compaction.
- evidence: read
- severity: medium
- size: function
- cause: compact pin priority only sorts explicitly celled children
- confidence: sure

## Capacity checks reject a free cell when existing spans already overlap
- where: src/layout/grid/dims.ts:78 (requestedArea)
- scenario: In a `cols: 3, maxRows: 1` grid, A starts in column 0 and spans two columns. B starts in column 1 and is already unplaced because it overlaps A. Drop a one-column child in column 2. The target cell and final packing both have room, but acceptance counts B's cell as well as A's span and the arrival, gets four against capacity three, and refuses the drop.
- evidence: read
- severity: medium
- size: function
- cause: capacity sums overlapping footprints when their origins differ
- confidence: sure

## The grid options promise a conflict error for an intentionally ignored cap
- where: src/layout/grid/config.ts:5 (GridConfig)
- scenario: A caller supplies `cols: 3, maxCols: 4, maxItems: 6`. The comments say combining maxCols with maxItems throws, but the fixed column count makes maxCols inactive and both layout and acceptance succeed. The configuration tests explicitly require that behavior, so the option comments should qualify the exclusivity rule to cover active maximums.
- evidence: read
- severity: low
- size: line
- cause: option comments omit the inactive-cap exception
- confidence: sure

## Overlapping rows use the final row's edge for overflow and alignment
- where: src/layout/grid/geometry.ts:123 (gridGeometry)
- scenario: Transpose the overlapping-column case from overflow.test.ts. Use two children, `cols: 1, tracks: { rows: [100, 30] }, gap: -60` and an 80px-tall viewport. The second row starts at y=40 and ends at 70, while the first ends at 100. The grid reports no vertical overflow. With `overflowMode: 'unplaced'` it also leaves the protruding child placed. With `align: 'end'` the first row moves down and ends at 110. The bottommost occupied edge should govern all three decisions.
- evidence: read
- severity: medium
- size: function
- cause: row fit and overflow use the final track's trailing edge
- confidence: sure

## Between justification leaves unused space after overlapping columns
- where: src/layout/grid/geometry.ts:213 (gridGeometry)
- scenario: Put a child in each column with `tracks: { cols: [100, 30] }, gap: -60, justify: 'between'` in a 130px-wide box. The last column's original right edge is 70, but the first reaches 100. The code adds 30px to the gap and the last column still ends at 100. Between justification promises to put the leftover space between columns, which would move the last column's right edge to 130.
- evidence: read
- severity: low
- size: function
- cause: spreading assumes every added gap extends the occupied edge by the same amount
- confidence: sure

## Fixed-width column fitting can produce an infinite column count with complete overlap
- where: src/layout/grid/dims.ts:35 (fitCols)
- scenario: Set fixed 60px cells with `cell: { w: 60 }, gap: -60` in a 300px-wide grid to fully overlap the cells. Negative gaps already support overlap in the grid. The stride is zero, so auto fitting produces Infinity, and reserving even the first child reaches an infinite typed-array allocation in CellPacker. The zero-stride combination needs a finite tiling or a configuration error before packing.
- evidence: read
- severity: low
- size: line
- cause: fixed-width fitting divides by an unchecked stride
- confidence: sure

## An invalid grid config is silently accepted until the first child appears
- where: src/layout/grid/layout.ts:46 (layoutGrid)
- scenario: Mount an empty grid with `maxItems: 4, maxRows: 2`. Layout returns an empty result without checking the options, but laying out the first child throws invalid-grid-config and canAccept throws even on an empty items list. The documented exclusive-cap rule should be enforced independently of child count.
- evidence: read
- severity: low
- size: line
- cause: empty layout bypasses dimension validation
- confidence: sure

## A fixed row count allocates columns for children excluded by maxItems
- where: src/layout/grid/dims.ts:181 (resolveDims)
- scenario: Lay out eight ordinary children with `rows: 1, maxItems: 2` in an 800px-wide grid. Width follows the area requested by all eight children, so the two admitted children are 100px wide and six columns are permanently empty. Changing the number of already unplaced children changes the widths of the two visible panes. Auto-sizing for the fixed row count should use the admitted demand.
- evidence: read
- severity: medium
- size: function
- cause: fixed-row dimension estimation does not apply the item cap
- confidence: sure

## A direct reorder preview leaves the source at its old index
- where: src/layout/grid/drop.ts:26 (projectGridDrop)
- scenario: Call the public grid layout with current children [A, B, C] and `preview: { insertId: 'A', insertIndex: 2, reorder: true, cursor: { x: 250, y: 10 } }`. Layout reports a preview but draws [A, B, C]. The documented layout preview should draw [B, C, A], which is also what the fast preview path draws from the same current children.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts, src/layout-types.ts
- size: design
- cause: a present source is treated as already spliced without an input flag distinguishing the two cases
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
