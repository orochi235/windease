## A tilted desktop corner misses the pointer on the axis that can still resize
- where: src/layout/warp/tilt.ts:234 (INVERT_PANE_EDGE)
- scenario: In a 400px-high desktop with tilt 1, put a window at x=100, y=100 with size 100×100 and max height 100. Drag its southeast grip 20px right and 30px down. The window can grow horizontally and its bottom must stay at y=200. The inverse computes x using the depth of the requested lower edge, then desktop clamps the height independently. The drawn right edge moves about 18px instead of 20px. Dragging farther down can pull the right edge left even while the pointer moves right.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/warp/compose.ts
- size: design
- cause: corner inversion uses the requested depth before the resize limits are applied
- confidence: sure

## A split grid divider can lose most of its hit area in an empty band
- where: src/layout/warp/map-result.ts:236 (bandAt)
- scenario: Use a resizable pixel-track grid with two 100px columns, three 100px rows, a -20px gap, panes in the first and third rows, and tilt enabled. The column divider has a middle-row band from y=80 to y=180. The neighboring panes overlap that band for only 20px each, but gridBandOwner selects one of them anyway. paneSpan then clips the divider to that 20px overlap before projection. The middle-row divider should retain a band across the empty track, as it does when there is no overlap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: partial overlap is sufficient to assign the entire band to a pane and clip it
- confidence: sure

## A horizontal drag at a swelled window's width cap changes its height
- where: src/layout/warp/swell.ts:295 (INVERT_PANE_EDGE)
- scenario: In a desktop with a stationary horizontal swell at x=50, gain 2, and reach 100, lay out a 100×100 window at x=0, y=100 with max width 100. Drag its southeast corner 40 drawn pixels right while keeping y fixed. The edge inverse predicts that the window will grow wider and its center will move away from peak magnification, so it requests extra height to hold the drawn bottom at its old y. Desktop clamps the width to 100 and still commits the height increase. The movement should leave the window at 100×100.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/warp/compose.ts
- size: design
- cause: cross-axis compensation uses the proposed main-axis edge before clamping
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 3 findings, files read: 5 -->
