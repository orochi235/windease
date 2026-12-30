## A viewport-only pass can replace the scrollable overflow
- where: src/layout/warp/compose.ts:271 (compose)
- scenario: Wrap a scrolling strip in a channel-only custom Pass with moves: false and affectsOverflow: false that returns a fresh overflow for its viewport result. The original content still extends beyond the strip, but the wrapper returns the pass's overflow directly. The same pass's overflow is ignored if another pass moves a rect.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: function
- cause: overflow replay skipped when no rect moves
- confidence: sure

## Strategy lifecycle and command hooks receive a pointer in the wrong frame
- where: src/layout/warp/compose.ts:617 (warp)
- scenario: Wrap a strategy whose command places a pane at context.pointer in tilt with strength 1. At a pointer above the near edge, layout gets the inverse-projected pointer while command gets the drawn coordinates and places the pane away from the pointer. The same forwarding path leaves navigate, land and depart pointers in the outer frame.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: function
- cause: event inverse supplied without hook pointer inverse
- confidence: sure

## Floating drag inversion replays passes at the pane's old position
- where: src/layout/warp/invert.ts:124 (invertFloatPoint)
- scenario: Drag a free pane in warp(floatingStrategy(), [swell({ axis: 'y', gain: 1.5 }), tilt({ tilt: 1 })]) from outside the swell radius into it. The drag path supplies mapped.panes[0] as size, which also has x and y. Spreading it last overwrites the candidate origin, so tilt is repeatedly inverted with the height at the old position instead of the proposed one and the grab can drift.
- evidence: read
- severity: medium
- fix: src/layout/warp/invert.ts
- size: line
- cause: rectangle spread overwrites candidate coordinates
- confidence: sure

## Swell can refuse a drop inside an empty grid cell that would stay in place
- where: src/layout/warp/compose.ts:510 (gridCellPoint)
- scenario: Use a 200×100 two-column grid with 100×100 cells and a single child in column 0. Wrap it with swell({ reach: 40, lift: 40 }), then drag an incoming child to (105, 80) with pointer tracking enabled. Column 1's center is at x=150, beyond the lift radius, so its cell would still occupy x=100–200 and y=0–100. The empty-cell calculation is gated on tilt, so the global inverse adds 40 to y and the grid returns no cell at y=120.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: function
- cause: empty-cell projection gated on tilt alone
- confidence: sure

## A tilted sparse grid allocates a rectangle for every empty cell on a drop probe
- where: src/layout/warp/compose.ts:516 (gridCellPoint)
- scenario: Use a scrollable 100-column grid with fixed cell sizes and a handful of cards at explicit positions, including row 9999 of an imported planning board. Move the drag pointer over an empty cell or gap in the visible area. Each probe constructs one million rectangles, applies the whole pass chain to them, and scans the transformed map before answering. The grid's actual layout only needs rectangles for the cards.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: design
- cause: dense Cartesian projection for sparse hit testing
- confidence: sure

## Files read

src/layout/warp/bow.ts  
src/layout/warp/compose.ts  
src/layout/warp/invert.ts
<!-- done: 5 findings, files read: 3 -->
