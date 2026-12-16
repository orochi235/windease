## A flowed pin loses the last count slot to a compacted explicit pane
- where: src/layout/grid/cells.ts:98 (reserveCells)
- scenario: Set two columns, maxItems: 1, and compact: 'up'. Give an unpinned pane a cell at (0, 0) and pin a second pane that flows. The explicit pane takes the only slot before flow runs. The pinned pane should win the count limit, as it does with compact disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compact reservation budgets for explicit pins only
- confidence: sure

## An ignored dimension cap bypasses maxItems conflict validation
- where: src/layout/grid/dims.ts:68 (readDims)
- scenario: Set cols: 3, maxCols: 2, and maxItems: 4. The strategy config validator reports a maxCols/maxItems conflict, but layout erases maxCols first and accepts the config. GridConfig documents that combining the caps throws. The same mismatch occurs with rows and maxRows.
- evidence: read
- severity: low
- fix:
- size: line
- cause: conflict validation runs after the conflicting keys are discarded
- confidence: sure

## Grid drop capacity charges for a colliding explicit pane that layout already excludes
- where: src/layout/grid/dims.ts:94 (requestedArea)
- scenario: Use a two-column, two-row grid with a two-column pane at (0, 0) and a two-row pane at (1, 0), in that order. The first owns the top row and the second is already unplaced. Adding one flowing pane fits on the empty bottom row, but canAccept rejects it because it counts five requested cells. The existing same-origin deduplication misses this overlap because the origins differ.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: area accounting identifies collisions solely by their top-left coordinates
- confidence: sure

## An explicit pin gets priority over an earlier flowed pin even without compacting
- where: src/layout/grid/cells.ts:117 (reserveCells)
- scenario: In a two-column grid with maxItems: 1, pin the first child at index 0 and leave it in flow. Pin the second at index 1 and set its cell to (1, 0). The explicit pass admits the second child before trying the first. The first pin should keep the slot, matching the child-order tiebreak for excess pins.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: count admission puts explicit reservations ahead of equally prioritized flow
- confidence: sure

## An overlapping top row can extend below the viewport without overflow or culling
- where: src/layout/grid/geometry.ts:123 (gridGeometry)
- scenario: Flow two children into one column with tracks.rows: [100, 30], gap: -60, and viewport height 80. The first row ends at 100 and the second at 70. Scroll mode reports no height overflow and unplaced mode keeps both rows because the fit check uses only the last edge. The tallest occupied edge needs 20 more pixels. The matching column case already has a regression test.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row fitting and overflow use the last track end as the bottommost edge
- confidence: sure

## A spanning rect can end before one of its own tracks ends
- where: src/layout/grid/axis.ts:100 (listedAxis)
- scenario: Give a pane a two-column span over pixel tracks [100, 30] with gap: -60, as in the overlapping columns supported by the grid overflow tests. The second track ends at x=70, so the pane is 70px wide even though its first track extends to x=100. The pane should cover both tracks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a span's end is taken from its final track instead of its furthest edge
- confidence: sure

## A fixed-width grid can throw when the configured overlap equals the cell width
- where: src/layout/grid/dims.ts:35 (fitCols)
- scenario: A fixed-cell icon grid with cell.w: 60, gap: -60, no cols or maxCols, and a 300px viewport derives Infinity columns. Reserving even one child then attempts an infinite typed-array allocation in CellPacker. Overlapping track geometry already supports negative gap. Automatic fitting needs a finite column result when the step is zero.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed-width fitting divides by the stride without checking whether it is positive
- confidence: sure

## A collapsed track removes span resize from unrelated panes
- where: src/layout/grid/layout.ts:78 (layoutGrid)
- scenario: Enable resizable on a three-column grid with a normal pane explicitly at (0, 0), column 1 empty, and a collapsed rail at (2, 0). The normal pane can grow to two columns without moving or reopening the rail, but its horizontal handle disappears as soon as that rail is held. The documented seam is available wherever the span can move.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: design
- cause: span resizing treats any held track on the axis as disabling the whole axis
- confidence: sure

## Direct grid layout previews ignore a reorder's requested index
- where: src/layout/grid/drop.ts:26 (projectGridDrop)
- scenario: Call the public gridStrategy.layout with flowing items [a, b], two columns, and preview { insertId: 'b', insertIndex: 0, reorder: true, cursor: { x: 0, y: 0 } }. The preview marks itself active but still draws [a, b], while getDropPreview for the same request draws [b, a]. LayoutStrategy.layout documents the prospective index, and the existing direct-layout test only covers an incoming item.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts, src/layout-types.ts, src/layout-node-adapter.ts
- size: design
- cause: the presence of the dragged item is treated as proof the host already spliced it
- confidence: sure

## A span clipped at the bottom forces unnecessary columns in a row-bounded grid
- where: src/layout/grid/dims.ts:181 (resolveDims)
- scenario: Set rows: 3 and leave columns automatic. Place one pane explicitly at (0, 2) with span.rows: 3 and add one flowing pane. Both fit in one column because the explicit span is clipped to one row. The sizing pass charges all three rows for the explicit pane, creates two columns, and draws both panes at half the available width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dimension estimation skips the clipping used during explicit reservation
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

<!-- done: 10 findings, files read: 8 -->
