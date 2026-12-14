## Swell shifts cell targeting before an empty grid draws anything
- where: src/layout/warp.ts:1070 (pointOnCell)
- scenario: Wrap an empty 200×200 grid configured with cols: 2, maxRows: 2 and fill: false in swell({ lift: 40 }). Set the hover pointer to (50, 80) and drop there. The layout returns unchanged because it has no placements or affordances. Cell targeting still inverts the point to (50, 120), assigning the first arrival to row 1 when the cursor is in row 0.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: unconditionally applying the point inverse when the pass left the layout unchanged
- confidence: sure

## Nesting tilt outside swell changes the reported scroll extent
- where: src/layout/warp.ts:994 (warp compose)
- scenario: In a 400×400 viewport with a flat pane x=350..400, compare warp(base, [swell({ reach: 40, gain: 2 }), tilt({ tilt: 1 })]) with the equivalent nested warp. With the hover at (380, 100), the flat chain ignores tilt for overflow and swells the right edge to x=415. The nested inner warp computes its content with the untilted pointer at x=515, putting the entire pane to the left of the reach and shifting it left by 20px. The outer warp reuses that already-evaluated content and reports no right overflow.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: inherited content retains hover coordinates transformed by a viewport-only pass
- confidence: sure

## A tab floated into a tilted desktop misses the drop point
- where: src/layout/warp.ts:1035 (warp float.place)
- scenario: Tear a tab sized 100×100 into a 400×400 desktop wrapped in tilt({ tilt: 1 }), dropping at (100, 100). The float hook globally unprojects the cursor and writes desktop placement (25, 100). Tilt draws the window at x≈83.3 because it projects that rect at the depth of its bottom edge, so the top-left misses the documented drop point.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout-types.ts
- size: design
- cause: float placement uses a point inverse for a rectangle drawn at its near-edge depth
- confidence: sure

## A swelled desktop title bar drifts away from a horizontal drag
- where: src/layout/warp.ts:663 (swell invertAffordance)
- scenario: In a headless host using warp(desktopStrategy(), [swell({ reach: 100, lift: 40 })]), hold the layout pointer at x=50 and drag a 100px-wide window from x=0 by 50px horizontally using its title band. The inverse uses the current title-band frame and sends dy=0 to the desktop. The pane's center moves from x=50 to x=100, reducing its lift from 40px to 20px. The title band drops 20px beneath the horizontal pointer path instead of keeping the grabbed point under the pointer.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: translation inverts against the old frame without accounting for the new pane's lift
- confidence: sure

## A tilted desktop's bottom-right resize grip drifts on both axes
- where: src/layout/warp.ts:507 (tilt invertAffordance)
- scenario: In a 400×400 desktop with tilt strength 1, resize a window at (0, 100) with size 100×100. Drag the bottom-right grip straight down by 40px. The resize-xy inverse uses the old scale of 2/3 and sends dx=0, dy=60. The new bottom-right corner projects to about (125.9, 218.5), up to 11.9px away from the requested vertical displacement and 7.4px left of the stationary cursor x. The grip should continue tracking both pointer coordinates as its depth changes.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/desktop/dispatch.ts
- size: design
- cause: corner resize uses the old affine frame while changing the pane's projection depth
- confidence: sure

<!-- src/layout/strip.ts is absent from the frozen commit. Its implementation is split across src/layout/strip/, which is outside the supplied findings scope. -->

## Files read
src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 5 findings, files read: 3 -->
