## Tilted desktop corner resizes move farther than the pointer
- where: src/layout/warp.ts:507 (tilt.invertAffordance)
- scenario: In a 400×400 desktop under tilt 1, resize the south-east corner of a window whose bottom is at y=200. A 30px downward drag maps through the current frame's 2/3 scale to 45 layout pixels, so the bottom moves to y=245 and projects from about 167 to 205, nearly 38px of screen travel. The corner should track the 30px drag as the pane's depth changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: corner resize uses a fixed frame inverse for changing depth
- confidence: sure

## Floating fill-snap can miss a pane directly under the pointer after tilt
- where: src/layout/warp.ts:818 (invertEvent)
- scenario: Wrap a floating strategy with snap 'fill' around a tiled layout, then tilt it by 1 in a 400×400 viewport. A tiled pane at (0,0) with size 100×100 draws at approximately (86,43) with size 57×57. Grab a 100px-high free floating item halfway down and drag over (90,50) on that tiled pane. The translation inverse uses the grab's 50px offset from the moving item's bottom edge and passes approximately (-4,7) to the fill hit test, outside the tiled pane. The hit test should use the tiled pane's drawn frame.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pane hit-testing reuses movement coordinates from the dragged item's frame
- confidence: sure

## A tab torn into a tilted desktop lands away from the cursor
- where: src/layout/warp.ts:1043 (warp float.place)
- scenario: Tear a tab with tearSize 100×100 into a 400×400 desktop under tilt 1, dropping its top-left corner at (100,100). The global inverse writes (25,100). Tilt draws the resulting pane using its bottom edge at y=200, giving it a top-left corner near (83,100). The actual pane's top-left corner should land at the drop point.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout-types.ts
- size: design
- cause: point inversion ignores pane size and the near-edge projection anchor
- confidence: sure

## Swell leaves sticky track seam bands in their old coordinates for an outer tilt
- where: src/layout/warp.ts:220 (mapResult)
- scenario: Nest a swelled two-row grid with a sticky first column inside an outer tilt. With 100px rows, a horizontal swell with lift 40 and a hover centered on the divider lifts both bordering cells by 20px. The divider's bounding rect moves, but its saved first-row band remains at y=0 through 100, instead of y=-20 through 80. The outer tilt splits and projects using that stale band and places the divider segment at the wrong x coordinate for the row.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the sticky affordance return drops transformed band metadata
- confidence: sure

## Tilted sticky column dividers detach from their cells while scrolling
- where: src/layout/warp.ts:217 (mapResult)
- scenario: In a horizontally overflowing grid with a sticky 100px first column and two 100px rows, tilt 1 in a 400px-high viewport shrinks the first row's divider and cell to a scale of 4/7 and the second row's to 2/3. Once scrolled far enough to pin both segments, the shared sticky group scale sets both divider centers near x=57, even though the second row's sticky cell ends near x=67. Each divider should stay at its own row's pinned cell edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all row segments use the same representative sticky pane width
- confidence: sure

## Dragging a desktop title through a swell field loses the pointer
- where: src/layout/warp.ts:665 (swell.invertAffordance)
- scenario: With horizontal swell at gain 2 and reach 100, drag the center of the title of a 100px-wide desktop window starting at x=0. Move the pointer from x=50 to x=100. With the hover updated to x=100, the pre-drag pane is 150px wide, so the affine inverse sends about 33px of layout travel. Once recomputed, the moved title's center draws at x=75, 25px behind the pointer, because the window changes scale as it translates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: title translation uses the old frame's scale across a nonlinear displacement
- confidence: sure

<!-- src/layout/strip.ts is absent from the frozen commit. -->

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 6 findings, files read: 3 -->
