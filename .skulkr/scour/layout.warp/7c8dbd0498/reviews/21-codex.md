## Wrapping a zoomed strip drops its focus-visibility policy
- where: src/layout/warp.ts:1078 (warp)
- scenario: Place a strip containing focusable panes A then B beside a focused pane C in an outer container, with the strip zoomed on B. Hide C. The plain strip supplies shownChildren, so successor traversal enters the strip and focuses B. Wrap that strip in bow or tilt and successor traversal focuses A, which the wrapped layout still withholds.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: function
- cause: strategy visibility hook omitted from forwarding
- confidence: sure

## Nesting tilt around a pointer-driven swell changes scroll extent
- where: src/layout/warp.ts:1004,1059 (warp.compose)
- scenario: In a 100px-tall viewport, place a pane starting at y=0 and use vertical swell with gain 2 and reach 100, then tilt 1 with the default horizon. At screen pointer y=12.5, tilt inverts the pointer to y=0. The content-only replay for warp(base, [swell, tilt]) runs swell at y=12.5 and reports about 11.72px of top overflow. For warp(warp(base, [swell]), [tilt]), the inner wrapper has already measured content with pointer y=0, where the pane's top edge stays fixed and there is no top overflow. Both strategies draw the same panes, yet report different scroll extents. Content-only swell should receive the same pointer regardless of how the passes are grouped.
- evidence: read
- severity: medium
- size: design
- cause: inherited overflow geometry already depends on the excluded viewport inverse
- confidence: sure

## Tilting a desktop shifts a torn-off tab away from the drop point
- where: src/layout/warp.ts:1109 (warp float.place)
- scenario: Tear a tab with tearSize 100×60 into a 400×200 desktop warped by tilt 1 and release at (100, 50). The top-left corner should land there. The point inverse uses depth at y=50 and stores x=25, y=50. The window is drawn using depth at its bottom y=110, so its resulting left edge is about x=79.31. The destination's float hook needs the inverse for the window's drawn frame, which depends on its height.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout-types.ts
- size: design
- cause: point projection inverted for a size-dependent rectangle projection
- confidence: sure

## A tilted desktop's north resize edge outruns the pointer
- where: src/layout/warp.ts:514 (tilt.invertAffordance)
- scenario: In a 400×200 desktop, tilt 2 with the default horizon and give a window y=0, height 100, and an 8px north resize handle. Pull the handle's center down 10 screen pixels. Desktop resize keeps its bottom at y=100, so the draw scale remains 0.5 and the correct table delta is 20px. The inverse instead projects the north handle center at its own depth (y=4), then inverts a 10px change around that point. It sends about 35.34px to desktop, moving the drawn handle about 17.67px for the 10px pull.
- evidence: read
- severity: medium
- size: function
- cause: resize inverse uses seam depth instead of the attached pane's fixed near edge
- confidence: sure

## Vertical swell leaves a grid's column resize handle between the drawn dividers
- where: src/layout/warp.ts:178,1016 (mapResult, warp.compose)
- scenario: Lay out a 2×2 grid with 100px tracked rows and columns, resizable tracks, and no gap. Wrap it in swell({ axis: 'y', lift: 40, reach: 100 }) and set pointer y=50. The top row's two panes meet at x=60 and the bottom row's panes meet at x=100. The single column resize affordance is mapped at the whole divider's midpoint and sits at x=80 for both rows. Neither visible divider has a handle under it. The existing per-row splitting only runs for tilt.
- evidence: read
- severity: medium
- size: function
- cause: cross-axis lift varies by row but seam mapping keeps one main-axis position
- confidence: sure

## Swell makes a stack's reserved header overlap its body
- where: src/layout/warp.ts:225 (mapResult)
- scenario: Render a stack in a 200×200 container with a 40px top header and draw tabs using its reported band. Apply horizontal swell with gain 2, no lift, and pointer x=100. The header and body have the same center x, so both double in height about their separate y centers. The reported tab band becomes y=-20 to 60 while the active body starts at y=-40. The tab band is entirely inside the pane instead of occupying the reserved space beside it.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts, src/layout/channel-rects.ts
- size: design
- cause: independent transforms for a reserved band and the body beside it
- confidence: sure

## Pulling a tilted window just above the desktop can send it thousands of pixels away
- where: src/layout/warp.ts:435 (unproject)
- scenario: Use an unclamped desktop with a 200px-high viewport, tilt 2, and title dragging. With the pointer captured near the top edge of a window and about 80 layout pixels above its bottom, pull it up to screen y=-49 relative to the desktop. This is reachable with a desktop below a toolbar or other content. The inverse yields table y around -16,780, shrinking the window to almost nothing. At y=-50 the denominator reaches zero and the fallback abruptly returns screen y as a layout coordinate. Continued motion through this boundary should keep the window recoverable and avoid the discontinuous jump.
- evidence: read
- severity: medium
- size: function
- cause: singular inverse followed by identity fallback
- confidence: sure

The requested `src/layout/strip.ts` is absent at the frozen commit. Its replacement entry point and zoom implementation under `src/layout/strip/` were read as call context.

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 7 findings, files read: 3 -->
