## A tilted desktop's north and south resize handles drift away from the cursor
- where: src/layout/warp.ts:496 (desktopCorner)
- scenario: In a 400×400 tilted desktop with tilt 1 and horizon 0.25, put a resizable 200px-high window at y=0. Drag the north edge downward. Its window bottom stays at y=200, so the drawn top moves at scale 2/3. Warp interprets the `resize-y` handle as a generic divider and inverts the projection around y=0, where the slope is about 0.44. The edge moves about 1.5 times as fast as the pointer, although the northwest corner tracks it. The south edge also takes the generic path and misses the depth correction used by the south corners.
- evidence: read
- severity: medium
- size: function
- cause: pane-edge inverse limited to corner handles
- confidence: sure

## A tilted strip measures bury travel at a different depth from its drawn handle
- where: src/layout/warp.ts:203 (mapResult)
- scenario: Use a horizontal tilted strip with `resizeMode: 'neighbor'`, `overshoot: 'hide'` and `crossAlign: 'start'`. Give the first pane a 100×100 preferred box and a 180° turn, and let it grow by 60px before the second pane reaches its floor. At a 400px viewport height and tilt 1, the growing pane keeps its 100px cross extent, so the seam's drawn frame converts 60px of flat travel to about 34px. Warp reports the full 60px because the flat strip handle extends to the viewport's near edge. The hide gesture consequently budgets extra pointer travel before counting overshoot.
- evidence: read
- severity: medium
- size: function
- cause: bury travel bypasses the owning pane's projection
- confidence: sure

## A tilted horizontal strip divider lags when resizing changes its pane's cross extent
- where: src/layout/warp.ts:580 (tilt.invertAffordance)
- scenario: In a 400×400 horizontal strip with tilt 1, use a square 100px-wide first pane and `crossAlign: 'start'`. Its divider starts at screen x≈142.86. Drag 10px right with room to widen the pane. The inverse divides by the original scale 4/7 and writes a 17.5px increase. The square's new height moves its near edge toward the viewer, changing the scale, so the divider lands at x≈151.65 instead of x≈152.86. Continued dragging accumulates the difference.
- evidence: read
- severity: medium
- size: design
- cause: resize inversion freezes the pane's depth while the resize changes it
- confidence: sure

## A tab torn into a tilted desktop opens away from the drop point
- where: src/layout/warp.ts:1207 (warp float.place)
- scenario: Tear a tab with a 100×100 tear size into a 400×400 desktop wrapped in tilt 1 with the default horizon. At screen (150, 50), Warp inverts the cursor to (100, 0). The desktop uses that as the flat window origin, but tilt projects its top-left using the new window's bottom edge at y=100. The new window appears at about (142.86, 42.86) rather than opening with its corner at the drop point.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout-types.ts
- size: design
- cause: point inversion ignores the incoming window's extent
- confidence: sure

## Tilted fill snapping misses a pane under the cursor
- where: src/layout/warp.ts:950 (invertEvent)
- scenario: Wrap a floating grid using `snap: 'fill'` in tilt 1 at 400×400. The flat top-left 100×100 tile draws at x≈85.71 to 142.86 and y≈42.86 to 100. Drag a 40px-high free-floating pane grabbed halfway down to screen (120, 45). Warp inverts the drag with the floating pane's 20px grab-to-bottom distance and forwards a flat y≈−8.41. The floating strategy uses that translation point for hit-testing and misses the tile under the cursor.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: design
- cause: fill hit-testing uses the dragged pane's motion inverse
- confidence: sure

## An outer tilt splits sticky column handles at the grid's old row boundaries
- where: src/layout/warp.ts:257 (mapResult)
- scenario: Wrap a grid with a sticky first column and two 100px rows in vertical swell, then wrap that result in tilt. With gain 2, reach 100 and the inner pointer at y=100, the swelled rows occupy y=−50 to 100 and y=100 to 250. The sticky column handle's overall rect is updated, but its two band records stay at 0 to 100 and 100 to 200. The outer tilt splits from those stale records and maps only part of each neighboring pane, leaving the handle short at both ends.
- evidence: read
- severity: medium
- size: line
- cause: sticky affordance branch drops the remapped band records
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 6 findings, files read: 3 -->
