## A compact grid can give its last item slot to an unpinned child ahead of a pin
- where: src/layout/grid/cells.ts:98 (reserveCells)
- scenario: Use `cols: 2, maxItems: 1, compact: 'up'` with an unpinned child explicitly at (0,0) and a pinned child without a cell. The compact pass fills the only slot with the explicit child before flow gets to the pin. The pin should win the count limit and can fit a free cell.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: compact reservation only prioritizes pins among explicit children
- confidence: sure

## A partially overlapping existing widget can block a drop into a free cell
- where: src/layout/grid/dims.ts:78 (requestedArea)
- scenario: In a 3-column grid with `maxRows: 2`, resize an explicitly celled widget at (0,0) to 2×2 while another 2×2 widget is anchored at (1,0). The latter is now unplaced because the blocks collide. Drop a 1×1 widget into (2,0). The live pack can place it, but capacity rejects the drop because it counts all four cells of the unplaced widget and totals nine against six. Only collisions with identical anchors receive any discount.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: design
- cause: capacity charges for overlapping reservations with different anchors
- confidence: sure

## A fixed-width grid can throw when its negative gap fully overlaps the cells
- where: src/layout/grid/dims.ts:35 (fitCols)
- scenario: Lay out two dock tiles in a 100px-wide grid with `cell: { w: 60 }, gap: -60` and no column cap. The width-fit calculation divides by the zero stride and passes Infinity as the column count. Reserving the first cell then attempts to allocate an infinite-sized occupancy mask. The layout needs a finite count when cells share a start.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/tiling.ts
- size: function
- cause: width fitting assumes strictly positive track stride
- confidence: sure

## Overlapping rows can extend past the viewport without being reported or culled
- where: src/layout/grid/geometry.ts:123 (gridGeometry)
- scenario: Put two panes in one column with row tracks [100, 30], a -60px gap, and an 80px-tall viewport. The second row ends at 70px, but the first ends at 100px. The fit check reports no overflow in scroll mode and keeps both panes in unplaced mode. It should account for the first row's 20px overhang, as the column calculation does for the same tracks.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: function
- cause: vertical extent assumes the final row ends farthest down
- confidence: sure

## A span can be narrower than a track it covers when tracks overlap
- where: src/layout/grid/axis.ts:98 (listedAxis)
- scenario: Use column tracks [100, 30] and a -60px gap. A widget spanning the two columns starts at 0 and is drawn 70px wide, even though the first track alone extends to 100px. Growing a one-column widget into the second column shrinks it and can make its overflow disappear. The spanning rectangle should cover the tracks it reserves.
- evidence: read
- severity: medium
- fix: src/layout/grid/axis.ts
- size: function
- cause: span extent measures only the last track's trailing edge
- confidence: sure

## Direct grid reorder previews can leave the dragged child in its original order
- where: src/layout/grid/drop.ts:25 (projectGridDrop)
- scenario: A headless caller lays out [a, b] with `cols: 2` and a preview for existing child a with `insertIndex: 1, reorder: true`. The grid reports `isPreview: true` but still shows a on the left. The same request through `getDropPreview` shows a on the right. The public layout preview contract accepts an insertion index for an existing child.
- evidence: read
- severity: low
- fix: src/layout/grid/drop.ts, src/layout/grid/strategy.ts
- size: design
- cause: projection assumes an existing preview item has already been moved
- confidence: sure

## The grid config type omits the rule that explicit columns disable explicit rows
- where: src/layout/grid/config.ts:3 (GridConfig)
- scenario: Configure `cols: 3, rows: 2` expecting a 3×2 cap. The seventh child occupies a third row because the explicit column count disables `rows`. The interface documents explicitly set dimensions but omits this precedence and the required `maxRows` spelling for a fixed column count with a row cap.
- evidence: read
- severity: low
- fix: src/layout/grid/config.ts
- size: line
- cause: dimension precedence missing from the config contract
- confidence: sure

## Fit orientation chooses the wrong column count for ordinary spanning tiles
- where: src/layout/grid/dims.ts:165 (resolveDims)
- scenario: Auto-fit four flowing panes, each with `span: { rows: 2 }`, in a 300×600 viewport. The score treats them as four unit cells and picks one column on a tie with two. Actual packing then makes eight 75px-high rows. Two columns would make four 150px-high rows and square 150×150 cells, the better fit promised by the option.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/tiling.ts
- size: design
- cause: fit scores unit-item rows before packing spans
- confidence: sure

## Negative gaps can place panes beyond the leading viewport edge without overflow
- where: src/layout/grid/layout.ts:133 (layoutGrid)
- scenario: Lay out two children with `tracks: { cols: [30, 100] }, gap: -60` in a 100px-wide viewport. The second starts at x=-30 and ends at x=70. The result omits overflow, so a host relying on that result has no indication that 30px is clipped off the left. The overflow contract has a `left` field for this case. The same problem affects `top` for rows.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts, src/layout/grid/layout.ts
- size: function
- cause: overflow only measures trailing edges
- confidence: sure

## A span handle can be advertised even when dispatch refuses every step
- where: src/layout/grid/layout.ts:86 (layoutGrid)
- scenario: Use `cols: 2, cell: { w: 60 }, gap: -60, resizable: true` and a tile with a two-column span. Layout advertises a horizontal handle with a minimum span of one. A keyboard step toward that minimum does nothing because dispatch rejects a zero stride before checking whether the event even carries a pointer. The advertised keyboard action should change the span.
- evidence: read
- severity: low
- fix: src/layout/grid/layout.ts, src/layout/grid/resize.ts
- size: function
- cause: affordance bounds omit the dispatch stride guard
- confidence: sure

## A zero-height final row still takes a gap from the open rows
- where: src/layout/grid/axis.ts:89 (listedAxis)
- scenario: In a one-column, 100px-tall grid with a 10px gap, put one open pane above a child collapsed to zero. The open pane gets only 90px because the gap after it is still charged, even though there is no visible row below it. When the open pane has a 100px minimum in scroll mode, the stray gap even reports 10px of overflow. A fully closed final track should release its adjoining gap.
- evidence: read
- severity: medium
- fix: src/layout/grid/axis.ts, src/layout/grid/geometry.ts
- size: function
- cause: gap accounting only tests the track before each gap
- confidence: sure

## The item limit masks a smaller capacity set by explicit tracks and rows
- where: src/layout/grid/dims.ts:188 (fitsCapacity)
- scenario: Set `tracks: { cols: [100, 100] }, rows: 1, maxItems: 3` and drag a third unit pane into the two occupied cells as an ordinary insert. Acceptance returns true from the item-count check, while layout has only two slots and leaves the arrival unplaced. All three options are active and legal together. The drop needs to pass both limits.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: line
- cause: item-count check short-circuits the cell capacity check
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

<!-- done: 12 findings, files read: 8 -->
