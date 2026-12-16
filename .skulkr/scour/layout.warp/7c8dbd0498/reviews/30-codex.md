## A resize under swell followed by tilt inverts through a different swell field
- where: src/layout/warp.ts:1002 (invertPoint)
- scenario: Compose a horizontal strip with x-axis swell followed by tilt. Hover over a seam above the near edge and away from the vanishing line, then drag it. Layout centers the swell field at the pointer with tilt already inverted. The resize inverse centers it at the pointer before tilt is inverted, giving a different flat delta and moving the seam by the wrong amount.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inverse receives the pass's output-space pointer
- confidence: sure

## A warped floating window cannot snap to another frozen pane after scrolling
- where: src/layout/warp.ts:1555 (warp forwarded event)
- scenario: Use a tilted floating grid with snap set to fill and two frozen columns. Scroll horizontally past the natural position of both columns, then drag a free window onto the visible second frozen column. Warp compares the pointer with that target's unscrolled rect. It only compensates for scroll when the target shares the grabbed window's current sticky frame. It forwards a null target, preventing the floating strategy from using its own sticky-aware hit test.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill hit-testing ignores target sticky insets
- confidence: sure

## Floating fill can select the grid pane painted underneath another pane
- where: src/layout/warp.ts:1568 (warp forwarded event)
- scenario: Wrap a tilted grid in floatingStrategy with snap set to fill, then wrap that in swell. Use adjoining cells with different row spans whose drawn frames overlap. When their fractional depths round to the same integer, React paints the later cell on top. If the earlier cell has the larger fractional depth, dragging a floating window onto the overlap snaps it to the earlier cell instead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fill compares fractional depth while rendering rounds it
- confidence: sure

## Tearing a tab into a desktop with two tilt passes misses the requested corner
- where: src/layout/warp.ts:1453 (warp float.place)
- scenario: Compose a desktop with two tilt passes and tear a 100×100 tab into it away from the near edge. The outer tilt projects the pane using its height after the inner tilt has shrunk it. Float placement inverts both tilts with the original 100px height, so after layout the window's top-left differs from the requested drop point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: every inverse uses the same undeformed pane size
- confidence: sure

## A tilted strip seam slips under the pointer when a turned pane is resized
- where: src/layout/warp.ts:1331 (correctStripResize)
- scenario: In a horizontal tilted strip with crossAlign set to start, resize a turned pane with a preferred size and no aspect hint down below its preferred footprint. Its cross extent shrinks along with its width, sending its near edge further into perspective. The seam is redrawn at that new depth, but drag conversion keeps the old depth because the correction only looks for an aspect hint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: depth correction omits turn-derived cross sizing
- confidence: sure

## A swelled seam can arm overshoot before a pane reaches its floor
- where: src/layout/warp.ts:224 (mapResult)
- scenario: Enable neighbor resizing and overshoot hide on a horizontal strip with x-axis swell. Keep the swell cursor near the seam and drag toward a floor in a gesture that crosses the steep part of the magnification field. The pane edge actually travels through the nonlinear main-axis map. Bury travel instead extrapolates the average scale of the entire current pane, so it can underestimate the distance to the floor and count part of the resize as overshoot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint projects through a fixed pane frame
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 6 findings, files read: 3 -->
