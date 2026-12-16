## Warping a zoomed strip drops the visibility filter used by focus
- where: src/layout/warp.ts:1078 (warp)
- scenario: Register a warped strip with visible, focusable children A, B and C and zoom B. After the focused B is hidden, keep C visible but exclude it via maxItems: 1. The flat strip's shownChildren selects A, while the warped strategy supplies no visibility filter and focus succession can select withheld C instead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shownChildren omitted from the composed strategy
- confidence: sure

## Tilted north-edge resize moves the window edge farther than the pointer
- where: src/layout/warp.ts:513 (tilt.invertAffordance)
- scenario: In a 400px-high tilted desktop with tilt: 1, drag the north resize handle of a window at y=100 with height 100 down by 20 screen pixels. The fixed south edge leaves the window at scale 2/3, so its top must move by 30 layout pixels. The inverse instead unprojects the north handle at its own depth, yielding about 33 layout pixels, so the handle overshoots the pointer on repeated drags.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: north resize inverted at the handle depth instead of the fixed window depth
- confidence: sure

## Torn tabs miss the drop point in a tilted desktop
- where: src/layout/warp.ts:1099 (warp float.place)
- scenario: Tear a tab sized 100×100 out of a stack onto a 400×400 desktop warped with tilt: 1, at container point (100,100). The point inverse stores the window at (25,100), using the depth of its top edge. The desktop's next layout projects its top-left using the depth of its bottom edge and draws it near (83,100). The float hook promises the drawn top-left at (100,100).
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: point inverse lacks the floated pane's size
- confidence: sure

## A tilted corner resize slides sideways during a vertical drag
- where: src/layout/warp.ts:513 (tilt.invertAffordance)
- scenario: In a 400×400 desktop at tilt: 1, take a window at (0,100) with size 100×100. Its shown southeast corner is near (133,167). Drag the southeast handle straight down with a stationary pointer x. Warp forwards zero horizontal delta, but lowering the near edge increases the scale and shifts the shown right edge left. The corner should follow the pointer on both axes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: corner inverse handles x independently of the changing projection depth
- confidence: sure

## Nesting a camera around swell changes the scrollable overflow
- where: src/layout/warp.ts:1058 (warp compose)
- scenario: Use a 400×400 viewport, a non-filling strip with one 100px pane starting at x=0, a horizontal swell with reach: 40 and gain: 2, and an outer tilt of 1. At pointer (20,200), a single warp listing swell then tilt computes content overflow at swell cursor x=20 and reports 15px left overflow. Nesting the same two passes in separate warp calls draws the same rects, but the inner swell has already measured content using the camera-inverted x=-52 and reports no left overflow. A viewport-only camera should leave the same scrollable extent in both compositions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited overflow geometry uses a pointer transformed through the outer viewport-only pass
- confidence: sure

## A swelled strip divider lags a drag that starts under the pointer
- where: src/layout/warp.ts:898 (invertEvent)
- scenario: Start a horizontal drag at the center of an unstepped strip divider at x=100, with a hover-driven swell of gain 2 and reach 100. Move to x=120. The swell map fixes the cursor, so the divider must move to flat x=120 to stay under it. The previous pointer x=100 is inverted through the new field centered at x=120, giving about x=109.7, and strip receives only about 10.3px of movement. The divider ends up behind the pointer even though there is room to resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both ends of the drag delta use the new pointer-dependent field
- confidence: sure

## A tilted seam can reach and pass its bury threshold without arming
- where: src/layout/warp.ts:152 (mapResult)
- scenario: Use a neighbor-resize strip with overshoot: 'hide', a 24px bury threshold and 60 flat pixels of travel to a pane's floor. Tilt the strip so its horizontal divider is drawn at half scale. One pointer move of 56px takes the divider to its floor after 30 drawn pixels and pushes it 26 drawn pixels beyond, so releasing should hide the pane. Warp maps the divider rect and inverts the resize event, but leaves the bury tracker to subtract 60 flat pixels from 56 drawn pixels. The tracker sees no overshoot, and releasing leaves the pane visible.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: design
- cause: warped gesture delta and remaining travel use different coordinate spaces
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

The frozen commit lacks src/layout/strip.ts. The file was split into src/layout/strip/ before this commit, and the replacement files are outside the findings scope.

<!-- done: 7 findings, files read: 3 -->
