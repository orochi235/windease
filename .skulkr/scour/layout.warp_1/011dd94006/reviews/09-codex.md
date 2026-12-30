## A viewport-only pass can change scroll extent without moving a rectangle
- where: src/layout/warp/compose.ts:271 (compose)
- scenario: A pass with moves: false reserves 24px below the panes by returning a fresh overflow object, as Pass.apply permits. Follow it with a viewport-only pass (affectsOverflow: false, moves: false) that omits overflow in its returned result. The fast return publishes the viewport result and drops the 24px of content overflow. A viewport-only pass that returns a different amount can likewise add scroll extent.
- evidence: read
- severity: low
- fix: src/layout/warp/compose.ts
- size: line
- cause: overflow reconciliation gated on rectangle movement
- confidence: sure

## Warp forwards screen-space hover coordinates to command, land, depart and navigate
- where: src/layout/warp/compose.ts:620 (warp)
- scenario: Wrap a custom layout whose command selects the tile under the supplied hover pointer in tilt({ tilt: 1 }). A 400px-wide layout can have a top-left tile drawn with its left edge near x=100, so the pointer over the tile can have a drawn x above 100 even though its table x is below 100. The layout receives an inverted hover pointer, but a host command receives the original drawn x and can select a different tile. The same forwarding view leaves the hover pointer untouched in land, depart and navigate.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: function
- cause: missing pointer mapping in the forwarded view
- confidence: sure

## A tilted sparse grid allocates a rectangle for every empty cell on a drop query
- where: src/layout/warp/compose.ts:519 (gridCellPoint)
- scenario: Configure a sparse 1,000 by 1,000 grid with cols: 1000, maxRows: 1000, fill: false, and fixed-size cells, and wrap it in tilt. Dragging over empty space allocates one million virtual placements for each cellAt query, then projects all of them and scans them. A board with a handful of actual panes can stall while hovering. The lookup needs only geometry for tracks and cells that could contain the pointer.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: design
- cause: eager Cartesian product of grid tracks during hit-testing
- confidence: sure

## Swell drop hit-testing skips the drawn frames of empty grid cells
- where: src/layout/warp/compose.ts:509 (gridCellPoint)
- scenario: Use a 100 by 200 grid with one column, two retained 100px rows (maxRows: 2, fill: false), and one child in row zero. Wrap it in swell({ lift: 40, reach: 120 }) and set the hover and drop point to (1, 165). A pane in row one would lift about 24px because its center is at x=50, so row one's drawn footprint includes y=165. The occupied row does not hit. Since there is no tilt, Warp uses the point inverse, which evaluates lift at x=1 and sends y=205 to grid.cellAt. The drop is rejected past the grid edge instead of targeting row one.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: function
- cause: virtual cell inversion enabled only for tilt
- confidence: sure

## Files read

src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts

<!-- done: 4 findings, files read: 3 -->
