## A new floating child named toString reads an inherited property as its position
- where: src/layout/floating.ts:381 (floatingStrategy compose)
- scenario: Initialize a floating container with one child, then add a sized floating child with the ID `toString` → the existing `at` object inherits `Object.prototype.toString`, so the lookup skips the default anchor and passes undefined x/y through the clamp, producing NaN placement coordinates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited properties treated as cached positions
- confidence: sure

## The first drag can fail to leave a seeded top-left corner
- where: src/layout/floating.ts:499 (floatingStrategy reduce)
- scenario: Float a sized panel with `defaultAnchor: 'top-left'` and the default 12px inset and snap threshold. Its first horizontal drag event moves 13px right → the saved seed (0,0) is considered close enough to the displayed origin (12,12), so the candidate is (13,0) and snaps back to (12,12). Applying the drag to the displayed origin gives (25,12), outside the snap threshold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: distance heuristic conflates seeded anchors with accumulated drag positions
- confidence: sure

## A page forwards pointer-driven affordance gestures in two coordinate systems
- where: src/layout/forward.ts:121 (forwardInner event)
- scenario: Put a pointer-driven vertical warp inside a page with a top bar. The page draws the warp using a layout pointer with the bar height subtracted. When dragging an inner seam, forwarding subtracts that height from `payload.point` but passes `layoutPointer` through unchanged → the inner warp inverts the drag against a different center than the one used to draw the seam, so the resize uses the wrong position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only one of the two event coordinates is translated
- confidence: sure

## Pin priority can leave a maxItems slot empty beside a pinned cell
- where: src/layout/grid-cells.ts:103 (reserveCells)
- scenario: Use a 300px-wide grid with `cell: { w: 100 }, rows: 1, maxItems: 2`. Pin a 1×1 child at the middle cell and a flowing 2×1 child. An unpinned 1×1 child requests the left cell → the reservation pass skips it to save a slot for the flow pin, but the middle cell prevents the pin from placing. The final layout shows only the middle child even though the left child fits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: speculative pin slots are never released after packing failure
- confidence: sure

## Compact grids admit unpinned cells ahead of pinned children
- where: src/layout/grid-cells.ts:84 (reserveCells)
- scenario: Set `cols: 3, maxItems: 1, compact: 'up'` and give an unpinned child an explicit cell while a pinned 1×1 child flows → the explicit child takes the only slot. Without compaction the pinned child is selected, and it fits in the compact grid too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compact reservation bypasses pin-aware capacity selection
- confidence: sure

## A grid resize can hide a sibling at a span below the advertised maximum
- where: src/layout/grid-reach.ts:204 (spanReacher probeReach)
- scenario: Use a resizable grid with four columns and `maxRows: 2`. Flow A (1×1), B (2×1), and C (1×2) in that order. A's maximum width is correctly reported as three cells, where B wraps and leaves a full-height column for C. Press Right on A's resize handle → the fast path accepts width two because it is below that maximum. A and B fill the first row and C disappears. The resize needs to check the requested span before committing it.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: function
- cause: a maximum is used as a contiguous range of valid spans
- confidence: sure

## Existing tile overflow blocks drops onto the floating layer
- where: src/layout/floating.ts:303 (floatingStrategy)
- scenario: Put two tiled children in `floatingStrategy(gridStrategy)` and lower the inner grid's `maxItems` to one. Drag a sized child marked `floating: true` from another container → forwarding removes it from the prospective tiles, but asks the grid whether its two existing tiles fit. The grid rejects the drop even though the arrival uses no tile and leaves tile capacity unchanged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the inner capacity check decides drops it does not lay out
- confidence: sure

## A floating arrival is laid out but reported as an inactive drop preview
- where: src/layout/floating.ts:402 (floatingStrategy compose)
- scenario: Preview a sized child marked `floating: true` over `floatingStrategy(gridStrategy)` when the grid has room. The wrapper correctly places the arrival on its floating layer and omits the preview from the tiled layout. It inherits the tiled layout's absent preview flag, so `getDropPreview` returns `accepted: false`, and the React binding omits its preview-source state despite using the draft placements.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview status is inherited from the layer that did not handle the arrival
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/grid-cells.ts
src/layout/grid-drop.ts
src/layout/grid-reach.ts

<!-- done: 8 findings, files read: 6 -->
