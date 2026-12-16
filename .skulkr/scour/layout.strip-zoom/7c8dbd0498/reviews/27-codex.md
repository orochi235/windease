## A tab torn into a tilted desktop lands away from the drop point
- where: src/layout/warp.ts:1207 (warp, float.place)
- scenario: Tear a 100px-high tab into a tilted desktop with a 400px-high viewport, tilt 1 and the default horizon, dropping at screen y=160. The float hook inverts the cursor to flat y≈191.3. The window uses its bottom edge at flat y≈291.3 to determine scale, so its displayed top is y≈171.8. The documented tear places the window corner at the cursor.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout-types.ts, src/layout/warp.ts
- size: design
- cause: point inverse uses the cursor's depth instead of the new pane's near-edge depth
- confidence: sure

## Swell gives inactive tabs a different band from their active sibling in a wrapped stack
- where: src/layout/warp.ts:263 (mapResult)
- scenario: Use swell over a desktop whose icon layout is a stack, with two icon tabs and one ordinary desktop window. The active icon has a placement so its band is mapped in that pane's frame. The inactive tab has no placement, and the ordinary window prevents the sole-pane fallback, so the inactive tab's band is transformed as independent geometry. With vertical swell and a cursor near the header, the header and body have different centers and therefore different scales. The shared band coordinates disagree depending on which tab's channels the host reads.
- evidence: read
- severity: medium
- size: design
- cause: rectangle-channel ownership inferred from the global placement count
- confidence: sure

## A tilted desktop's north resize handle overshoots the pointer
- where: src/layout/warp.ts:577 (tilt, invertAffordance)
- scenario: In a 400px-high desktop at tilt 1, put a 100px-high window at y=100 and drag the middle of its north resize edge down by 20px. The window's bottom stays at y=200, so its scale stays at 2/3 and the required flat travel is 30px. The north handle has kind resize-y, so desktopCorner does not recognize it and the code instead unprojects the motion as if the handle itself were changing depth. That returns roughly 34px of flat travel and the displayed handle moves past the pointer.
- evidence: read
- severity: medium
- size: function
- cause: desktop edge handles use the generic perspective seam inverse
- confidence: sure

## Nested swell and tilt lose the horizontal positions of grid divider segments
- where: src/layout/warp.ts:219 (mapResult)
- scenario: Put two 100px rows and two 100px columns in a resizable grid. Wrap it in vertical swell with reach 100 and lift 40, then wrap that strategy in tilt. With the pointer at the center of the first row, swell moves that row's column boundary 40px left and leaves the second row's boundary horizontally unchanged. The inner warp saves only y and h for each divider segment, so the outer tilt projects both segments from the x of the overall divider. At least one segment misses its visible cell boundary. A single warp with the same two passes splits the seam before swell and preserves each row's x.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts, src/layout/warp.ts
- size: design
- cause: per-row divider geometry stores only its vertical span
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 4 findings, files read: 3 -->
