## Floating a tab into a tilted desktop misses the drop point
- where: src/layout/warp.ts:834 (warp)
- scenario: Tear a 100×100 tab into a 400×400 desktop wrapped in tilt strength 1, with the default horizon and no clamp, at (100, 100). The point inverse stores (0, 100). The window is drawn using the projection at its bottom edge, where the scale is 2/3, so its drawn top-left lands at (66.67, 100). The drop contract places the drawn top-left corner at (100, 100).
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: point inverse used for a size-dependent rect anchor
- confidence: sure

## Swell can lift the hovered pane out from under a stationary pointer
- where: src/layout/warp.ts:479 (swell)
- scenario: With a 100×100 strip pane at the origin and the documented card-hand settings of gain 1.18 and lift 26, hover at (50, 95). At full focus the pane grows to 118px high and moves up 26px, so its bottom becomes y=83. The pointer is now outside the drawn and hit-tested pane, although the documented behavior keeps the hovered pane under the pointer.
- evidence: read
- severity: medium
- size: function
- cause: cross-axis lift ignores the pointer's position inside the pane
- confidence: sure

## Swell enables scrolling for unchanged clipped content
- where: src/layout/warp.ts:779 (warp)
- scenario: Wrap a 400px-wide clipped desktop with swell({ lift: 28 }). A window at x=350 with width 100 remains in exactly the same place when the cursor is at x=0, outside its falloff. Swell still returns a fresh result with focus channels, so warp reports 50px of right overflow and the host can scroll to the previously clipped region. A pass that changed only channels should preserve the base overflow.
- evidence: read
- severity: medium
- size: function
- cause: result identity used as a proxy for geometric movement
- confidence: sure

## Tilt draws grid resize handles away from the track edges
- where: src/layout/warp.ts:170 (mapResult)
- scenario: In a 400×200 grid with 100px pixel tracks and two 100px rows, tilt at strength 1 around the default vanishing x=200. The right edge of the first column is drawn at x≈133 in the top row and x=100 in the bottom row. The full-height column handle has no childId, so warp projects it using its bottom at y=200 and leaves its center at x=100 throughout. The top row's actual divider has no handle there.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts
- size: design
- cause: one projection frame for a handle spanning multiple projected rows
- confidence: sure

## Warped grid hit-testing can choose the pane behind the one React draws
- where: src/layout/warp.ts:861 (pointOnCell)
- scenario: In a 400×400 grid with 100px tracks, put a three-row pane in column 0, followed by a four-row pane in column 1, both starting at row 0. With tilt strength 1, the left pane reaches x=120 and the right pane starts at x=100. In the overlap at (110, 100), React draws the right pane on top because both z values round to 0 and it is later in child order. Warp compares the unrounded depths of 0.25 and 0, hits the left pane, and rejects the right pane's drop back onto its own cell.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: design
- cause: core hit-testing and rendered stacking use different depth orderings
- confidence: sure

## Zooming a strip pane clears its drawing rotation
- where: src/layout/zoom.ts:19 (zoomLayout)
- scenario: Give a strip pane hints.turn of 90 and zoom that pane. The zoom result replaces its rect with a plain rect and the React drawing stops rotating until zoom is cleared. The child's turn is node-intrinsic and can still be drawn inside the full reserved zoom box, using swapped drawing dimensions at 90 degrees.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/shape.ts
- size: function
- cause: zoom bypasses the strip's turn geometry
- confidence: sure

<!-- src/layout/strip.ts is absent at frozen HEAD 088f76e6989076b6db8f9b9e749fa9f8e6fad05e. Commit b38afe2 split it into src/layout/strip/. -->

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 6 findings, files read: 3 -->
