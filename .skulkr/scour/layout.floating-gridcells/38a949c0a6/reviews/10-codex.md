## Compact grids give a flowed pin's capacity slot to an unpinned cell
- where: src/layout/grid/cells.ts:96 (reserveCells)
- scenario: In a two-column grid with compact: 'up' and maxItems: 1, give one child a pin with no cell and give another child an explicit cell at (0, 0). The compact pass fills the sole slot with the unpinned child before the pin can flow. The pinned child should keep the slot, as it does with compaction disabled.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: compact capacity selection only prioritizes explicit pins
- confidence: sure

## A failed flowed pin can leave a grid slot empty that a celled child could fill
- where: src/layout/grid/cells.ts:127 (reserveCells)
- scenario: Use a 3-by-2 grid with maxItems: 3, fixed cell width, and two celled children in order at (2, 0) and (0, 0). Add a 1-by-1 flowed pin followed by a 3-by-2 flowed pin. The first cell is reserved and the second deferred to make room for both pins. The small pin takes (0, 0), the large pin cannot fit, and the deferred cell cannot be restored. Both explicit children and the small pin fit if the pin flows into (1, 0).
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: restoring deferred cells without repacking flowed pins
- confidence: sure

## A width below the reported grid resize maximum can evict a sibling
- where: src/layout/grid/reach.ts:198 (spanReacher)
- scenario: In a resizable grid with cols: 4 and maxRows: 4, reserve 1-by-2 cells at (0, 0) and (3, 0), and a 4-by-1 cell at (0, 2). Follow these with a flowed 1-by-1 pane and a flowed 1-by-2 sibling. At width 1 the sibling fits in column 2, and at widths 3 and 4 the first pane moves to row 3 and the sibling fits above it. Width 2 instead fills the only two free columns in row 0, stranding the sibling. Reach reports 4 correctly as a maximum, but dispatchGrid accepts intermediate growth without testing it. A single keyboard increment to 2 drops the sibling.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: line
- cause: dispatch treats the maximum as a contiguous range of valid spans
- confidence: sure

## Fill snapping misses a sticky pane when approached from a free floating item
- where: src/layout/floating.ts:252 (dragFill)
- scenario: Wrap a scrolling grid with a sticky top-row pane in floatingStrategy with snap: 'fill'. Scroll until that pane is displaced down in layout coordinates, then drag a free floater over its displayed face. Hit testing uses the pane's original rect. It adjusts only a pane the floater already fills, so the floater misses the visible target or fills a nonsticky pane behind it.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/react/affordances.tsx, src/layout-types.ts
- size: design
- cause: fill hit test has no displayed geometry for other sticky panes
- confidence: sure

## A wrapped strategy's null fast preview can suppress a valid incoming preview
- where: src/layout/forward.ts:393 (forwardPreview)
- scenario: Wrap a custom strategy in floatingStrategy and drag a tiled child in. Have the inner getDropPreview return null for that input and its layout place the incoming item without setting isPreview. The host's canonical layout path infers an accepted incoming preview from that placement. The forwarding path instead returns the draft with accepted: false, so the host receives preview geometry with its preview flag off.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: function
- cause: the forwarding path gives an inferred preview an explicit negative verdict
- confidence: sure

## Grid reorder previews keep a cell supplied through legacy meta
- where: src/layout/grid/drop.ts:26 (projectGridDrop)
- scenario: A caller creates LayoutItems with the supported legacy meta bag, puts A's cell at (0, 0), and asks gridStrategy.getDropPreview to reorder A after an uncelled B without a target cell. The projection removes cell from the new placement bag but keeps meta.cell. The next placementOf call resurrects the cell, so the preview holds A at (0, 0) instead of letting B flow there first.
- evidence: read
- severity: medium
- fix: src/layout/grid/drop.ts
- size: line
- cause: deleted cell survives in the legacy fallback bag
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/grid/cells.ts
src/layout/grid/drop.ts
src/layout/grid/reach.ts

<!-- done: 6 findings, files read: 6 -->
