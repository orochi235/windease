## A tilted column grip can follow a body cell across a frozen heading
- where: src/layout/warp/map-result.ts:211 (mapResult, gridBandOwner and bandAt)
- scenario: In a 400px-high grid with 100px tracks and no gap, place a two-row body cell in the left column and a top-sticky heading in the right column's first row. List the body cell first, enable track resizing, and use tilt 1. The first band of the column divider takes its x from the deeper body cell (about 133px), although the frozen heading starts at about 143px. Its height also includes the body cell's projection, so its frozen y inset becomes about -5px instead of 0. Scrolling holds a grip beside and partly above the heading instead of carrying it with the heading's edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: band owner selection only considers stickiness on the resize axis
- confidence: sure

## A frozen pane suppresses tilt depth for the entire ordinary layer
- where: src/layout/warp/tilt.ts:191 (tilt.apply)
- scenario: Tilt a vertical scrolling strip with overlapping panes and make its first pane sticky. The strip gives the frozen pane depth 2 and leaves the ordinary panes at depth 0. Tilt now leaves every ordinary pane at depth 0, including overlapping panes at different perspective depths. With the same geometry and no sticky pane, the farther ordinary pane receives the higher tilt depth. Freezing a pane should preserve its own elevated layer while tilt still orders the ordinary panes by depth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sticky overlay depth is treated as explicit ranking for every pane
- confidence: sure

## Warp probes every strip seam's limits during layouts that never use them
- where: src/layout/warp/map-result.ts:64 (mapBuryTravel and warpSeam)
- scenario: Move the pointer over a resizable strip wrapped in swell, with ordinary resize handles and no overshoot action. The strip deliberately defers measuring each seam's bounds until a consumer reads them. Warp reads them before it checks for a bury action, and its geometry copy also evaluates the enumerable getter. A pointer-driven layout or a drop preview consequently probes both ends of every seam, with each probe laying out the row again. The bounds should stay lazy when the caller only needs placement and handle geometry.
- evidence: read
- severity: medium
- fix: src/layout/frame-fields.ts, src/layout/warp/compose.ts
- size: function
- cause: eager reads and copies of lazy bounds
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 3 findings, files read: 5 -->
