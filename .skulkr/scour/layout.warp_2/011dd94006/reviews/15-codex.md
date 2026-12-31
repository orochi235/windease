## A warped grid divider loses most of an empty row's hit region when rows overlap
- where: src/layout/warp/map-result.ts:236 (mapResult, bandAt)
- scenario: Use tilt with a resizable 3-column grid, 100px tracks, a -20px gap, and cells at (0,0) and (2,1). The divider after column 0 has a second-row band spanning flat y=80..180. The only bordering pane is in row 0 and overlaps that band by 20px. gridBandOwner takes that incidental overlap as ownership and paneSpan clips the band to y=80..100 before projection. The rest of the second-row divider hit region disappears even though the base grid supplies the whole band.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incidental cross-axis overlap treated as band ownership
- confidence: sure

## Swell resizes a move-locked window vertically when its corner is dragged only horizontally
- where: src/layout/warp/swell.ts:279 (INVERT_PANE_EDGE)
- scenario: Use a horizontal swell with reach 100, lift 40 and gain 1, with the layout pointer at x=50. A 100×100 desktop window at (0,100) has lock.move and a southwest resize grip. Desktop emits this grip as resize-y because the left edge is locked. Drag the grip 40px right without moving it vertically. Swell still inverts the west edge, moving its hypothetical x from 0 to 40 and changing the calculated focus from 1 to 0.8. The south edge is then delivered 8 flat pixels upward. Desktop keeps the locked x but applies the unwanted height change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: encoded corner axes override the actual affordance axes
- confidence: sure

## Swell computes the free corner resize axis using a width the desktop clamps away
- where: src/layout/warp/swell.ts:295 (INVERT_PANE_EDGE)
- scenario: Resize a desktop southeast corner with a fixed horizontal swell field at x=50, reach 100 and lift 40, with gain 1. Start with a 100×100 pane at (0,100) whose minimum width is 80. Move the corner 80px left and 10px down. Swell solves the vertical input using a hypothetical width of 20 and focus 0.6. Desktop clamps the width to 80, which draws at focus 0.9, so the corner ends 12px above the requested vertical position while its height is free to change.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts, src/layout/desktop/resize.ts
- size: design
- cause: cross-axis inverse uses the unconstrained main-axis extent
- confidence: sure

## Tilt lets a height limit pull a corner sideways during a vertical drag
- where: src/layout/warp/tilt.ts:241 (INVERT_PANE_EDGE)
- scenario: In a 400×400 desktop with tilt 1 and the default horizon, put a 100×100 window at (0,100) with maxSize.h=120 and no width constraint. Drag its southeast grip 50 drawn pixels down without changing x. The inverse solves x at the requested depth, where the flat bottom would be about y=258. Desktop keeps that x adjustment but caps the flat bottom at y=220. The southeast corner ends near drawn x=137.7 instead of staying at its initial drawn x=133.3.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts, src/layout/desktop/resize.ts
- size: design
- cause: corner x inversion uses a depth beyond the pane's resize limit
- confidence: sure

## Files read
src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 4 findings, files read: 5 -->
