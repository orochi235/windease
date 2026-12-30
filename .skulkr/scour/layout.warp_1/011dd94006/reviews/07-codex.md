## Warp forwards the outer pointer to navigation and commands
- where: src/layout/warp/compose.ts:619 (warp)
- scenario: Wrap a flowed page strategy in a tilt and supply a hover pointer while navigating or issuing a page command. Layout and shownChildren give the pager the inverse-projected pointer, while the forwarded hooks receive the outer pointer. With a pointer-sensitive inner layout, the hooks can paginate a different set of children from the one displayed. The same forwarding gap applies to land and depart when their inputs include a pointer and container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing pointer transform in the forwarding view
- confidence: sure

## A viewport-only pass can replace scroll overflow without moving any rectangles
- where: src/layout/warp/compose.ts:271 (compose)
- scenario: Wrap a scrolling strip with a custom decoration pass that has moves: false and affectsOverflow: false and returns a result with its own overflow for its viewport. If no pass moves a rect, the early return exposes that overflow directly, so the host scrolls to the decoration's extent. The pass contract says viewport-only passes leave content overflow alone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflow replay gated on rectangle movement
- confidence: sure

## A swell-only grid hit test misses visibly shifted empty cells
- where: src/layout/warp/compose.ts:510 (gridCellPoint)
- scenario: Set up a two-by-two grid with 100px cells, one pane in the lower-left cell, and warp it with swell({ gain: 1, reach: 100, lift: 40 }). Hit the empty lower-right cell at (101, 175), supplying that same point as the hover pointer. That cell would lift by 20.4px because its center is x=150, so the point is within its projected y range of 79.6–179.6px. Without a tilt the empty-cell inverse is skipped, and the point inverse instead adds the full 40px of lift at x=101. The resulting y=215 is out of the grid, so the drop is refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic cell frames gated on tilt
- confidence: sure

## A tilted sparse grid projects every empty cell on each cell-hit miss
- where: src/layout/warp/compose.ts:517 (gridCellPoint)
- scenario: Build a scrollable tile editor with fixed 20px cells, 1,000 columns and 1,000 retained rows (fill: false), and a few items at explicit cells. With tilt enabled, hovering empty space during cell drop creates and transforms one million rects and builds their channel maps for each hit query. The regular sparse layout only has to draw the occupied cells. This stalls drag and preview even when the viewport shows only a small slice.
- evidence: read
- severity: medium
- fix: src/layout/geometry-hooks.ts, src/layout/grid/strategy.ts
- size: design
- cause: eager Cartesian expansion of a sparse grid
- confidence: sure

## Warp omits hidden children while resolving a preview cursor
- where: src/layout/warp/compose.ts:183 (compose)
- scenario: A custom strategy implements cellAt and uses the documented hidden input to reserve room for a reveal band, shifting the visible panes below it. Wrap it in tilt and render a drop preview while a child is hidden. The real preview layout receives hidden and draws the band. The internal layout used to choose the pane frame and invert the preview cursor gets no hidden list, so it can pick a different pane or invert against the wrong depth.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview frame lookup rebuilds an incomplete layout input
- confidence: sure

## Files read

src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts

<!-- done: 5 findings, files read: 3 -->
