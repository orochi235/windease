## A tilted desktop's north edge drifts away from the resize pointer
- where: src/layout/warp.ts:573 (tilt.invertAffordance)
- scenario: Wrap a desktop with tilt 1 and a 400px-high viewport. On a window at y=100 with height 100, drag the north edge upward while leaving the south edge fixed. The window scale stays 2/3 because its bottom sets its depth, so a 20px motion needs 30 layout pixels of resize. The edge is resize-y, so desktopCorner ignores it and the inverse instead uses the varying perspective depth of a free point around the handle's center. The edge moves by a different distance from the pointer on each drag increment.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: desktop edge mistaken for a free-depth seam
- confidence: sure

## A tilted desktop's south edge misses the pointer even though its south corners track it
- where: src/layout/warp.ts:1111 (warp.compose)
- scenario: On the same tilted desktop, drag the middle of the window's bottom edge. The bottom sets the entire window's scale, and the grab sits a few pixels above it inside the handle. The south corners use the offset-aware pane inverse, but the resize-y south handle never records a pane frame and is inverted as a free point. The grab drifts as the resized window's scale changes. The same path is taken by a southwest handle reduced to resize-y by lock.move.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: pane-aware resize inverse restricted to two-axis handles
- confidence: sure

## Tilted grids reject drops over the visible row of an empty cell
- where: src/layout/warp.ts:1234 (warp.pointOnCell)
- scenario: Tilt a 400×400 grid with 100×100 tracks and one pane in row 0, column 0, using tilt 1 and the default horizon. Row 0 is drawn at y≈43 through 100. Aim an incoming pane at (175,45), alongside that pane in empty column 1. The fallback applies the global point projection's inverse, which maps y=45 to y≈−12 and yields no grid cell. A pane in the intended slot is drawn over that pointer, so the empty slot and the same slot with an incumbent use different geometry.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/grid/strategy.ts
- size: design
- cause: empty slots inverted without their drawn row frame
- confidence: sure

## Tiled panes can fail to snap under a floating window in a tilted layout
- where: src/layout/warp.ts:950 (invertEvent)
- scenario: Use warp(floatingStrategy(gridStrategy), [tilt({ tilt: 1 })]) with snap set to fill. In a 400×400 viewport, the first 100×100 grid pane is drawn from about (86,43) to (143,100). Drag a 40px-tall floating window that rests at the near edge by a point 10px below its top, and move the pointer to (110,45). Warp inverts the grab using the floating window's 30px grab-to-bottom distance. That maps the pointer to a negative layout y, so the flat fill test misses the pane visibly under the pointer.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/floating.ts
- size: design
- cause: moving a grab and hit-testing a destination share one inverse
- confidence: sure

## A tilted stack's tab band can overlap the body it should border
- where: src/layout/warp.ts:267 (mapResult)
- scenario: Wrap a 400px-high stack with a 40px top header in tilt 1 with the default horizon. The body stays at y=40 because its bottom sits at y=400. The tab band is projected in its own frame and ends at y≈68. The tab band then covers about 28px of the pane that the header reserved space for.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: related band and body use independent projection depths
- confidence: sure

## Adding a floating window makes inactive tabs report a different swelled band
- where: src/layout/warp.ts:263 (mapResult)
- scenario: Use warp(floatingStrategy(stackStrategy), [swell({ gain: 2 })]) with a 200×200 viewport, two docked tabs, a 40px top header and the pointer at x=100. Without floating placements, both tabs use the stack body frame and report a band ending at the swelled body's y=−40. Show one floating window and the inactive tab loses that frame. Its band deforms around the band itself and ends at y=60, while the active tab still reports y=−40. Both channel entries describe the same band.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/stack.ts
- size: design
- cause: channel ownership inferred from total placement count
- confidence: sure

## Outer Warp drops window overflow added around a warped icon layout
- where: src/layout/warp.ts:1149 (warp.compose)
- scenario: Put a tilted grid inside desktopStrategy and wrap that desktop with Warp and a decorative bow. Give the grid a visible icon and put an ordinary unclamped window at x=350 with width 100 in a 400px viewport. Desktop reports at least 50px of right overflow. The outer Warp finds the content tag copied through the desktop result and rebuilds overflow from the inner grid's placements and extent alone. The window's rightmost 50px becomes unreachable by scrolling.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: inherited overflow provenance omits intermediate wrapper geometry
- confidence: sure

## Tilt puts a column resize segment away from the divider between two spanning panes
- where: src/layout/warp.ts:405 (splitGridSeams)
- scenario: Use two 100px-wide tracked columns and two 100px-high rows in a 400×400 grid. Make each column's pane span both rows, enable resizing and apply tilt 1. Both panes use their shared bottom at y=200, so the drawn divider is at x≈133. The top resize segment uses the first row's bottom at y=100 and lands at x≈143. Warp adjusts that segment's vertical span from the bordering panes but keeps its displaced x. The upper part of the visible divider has no grip on the divider itself.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: segment depth follows row subdivision instead of neighboring pane edges
- confidence: sure

## A tab torn into a tilted desktop lands below the drop cursor
- where: src/layout/warp.ts:1207 (warp.float.place)
- scenario: Tear a tab sized 100×100 into a 400×400 desktop wrapped with tilt 1, dropping at (200,150) away from other windows. Warp inverts the cursor to layout y≈178 as though it were a free point. The resulting window projects using its bottom at layout y≈278, so its top appears at screen y≈160. The tab tear promises to put that top-left corner at the drop cursor.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout-types.ts, src/tear.ts
- size: design
- cause: float placement inverts a point without the incoming window extent
- confidence: sure

## Nesting Warp changes scroll extent for the same swell and tilt
- where: src/layout/warp.ts:1150 (warp.compose)
- scenario: In a 400px-wide desktop put a window from x=350 to x=400. Compare warp(desktop, [swell({ gain: 2, reach: 40 }), tilt({ tilt: 1 })]) with warp(warp(desktop, [swell({ gain: 2, reach: 40 })]), [tilt({ tilt: 1 })]). At screen pointer (300,50) the displayed geometry is the same. The flat chain recomputes content from a swell centered at screen x=300, shifting the window's right edge to x=420. The nested chain inherits a swell centered at unprojected x=400, leaving the right edge at x=400. The flat version reports 20px of right overflow and the nested version reports none.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: inherited content stores a layout computed with a different pointer
- confidence: sure

## Warp suppresses diagnostics for shared flat configuration keys
- where: src/layout/warp.ts:1061 (warp)
- scenario: Configure desktopStrategy(gridStrategy) with flat overflowMode set to clip. Desktop accepts clip, but its grid receives the same key and supports squeeze, scroll or unplaced. The unwrapped desktop's spec reports the conflicting grid value. Wrapping the desktop in Warp clones the spec and loses the registered secondary validation, so the same configuration silently passes.
- evidence: read
- severity: low
- fix: src/layout/warp.ts, src/layout/config-check.ts
- size: function
- cause: cloned config spec drops identity-keyed validation metadata
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 11 findings, files read: 3 -->
