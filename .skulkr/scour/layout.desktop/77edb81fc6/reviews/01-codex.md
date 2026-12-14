## A minimized window without an icon slot changes where other windows resize and restore
- where: src/layout/desktop/dispatch.ts:41 (resizeWindow), src/layout/desktop/dispatch.ts:100 (dispatchDesktop)
- scenario: On a desktop with `minimize: 'icon'` and a one-slot icon layer, put a permanent icon first, then a minimized window with no saved coordinates, then a normal unpositioned window. Layout shades the minimized window at (0,0) and cascades the normal window to (24,24). Drag the normal window's west edge 10px right. Dispatch omits the shaded sibling, sees the normal window at x=0, and writes x=10 instead of x=34. Zooming and restoring the same normal window also saves (0,0) instead of its visible (24,24).
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts, src/layout/desktop/strategy.ts
- size: design
- cause: gesture geometry omits icon-layer fallback windows
- confidence: sure

## Shrinking a wrapped cascade window can send it to a different slot
- where: src/layout/desktop/dispatch.ts:77 (resizeWindow)
- scenario: In a 300px-wide desktop with wrap and resize enabled, put a 260px-wide unpositioned window first and a 290px-wide unpositioned window second. The second wraps to x=0 because it cannot fit at x=24. Shrink its east edge by 20px. Only the size is saved, so the smaller window now fits at x=24 and moves on both axes. Its west edge should stay at x=0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: east and south resize leave the cascade position implicit
- confidence: sure

## Resizing rewrites the saved position of a move-locked, clamped window
- where: src/layout/desktop/dispatch.ts:77 (resizeWindow)
- scenario: A 200px-wide window saved at x=500 is move-locked and opened in a 600px-wide desktop with clamp enabled. Its displayed x is 400. Resize only its south edge, which the move lock permits. The patch also saves x=400, so reopening at 800px wide leaves it at 400 instead of returning to its saved x=500. The resize should change only height.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clamped position is persisted even on an untouched axis
- confidence: sure

## Incoming icons never reach the wrapped strategy's landing hook through ContainerHost
- where: src/layout/desktop/strategy.ts:129 (desktopStrategy.land)
- scenario: Wrap an assigned page strategy in a desktop and show page 0. Move an icon carrying page 1 from another parent into the desktop. ContainerHost deliberately excludes the arrivals from the landing hook's items. Desktop intersects the arriving IDs with the icons in those items, drops the incoming icon, and never calls the page hook to put it on page 0. The icon retains its old parent's page assignment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arriving IDs are classified against the pre-arrival item list
- confidence: sure

## A minimized window's old grid span blocks valid icon-layer cell drops
- where: src/layout/desktop/strategy.ts:145 (desktopStrategy.cellAt)
- scenario: Drag a minimized window from another container into a desktop with a three-column grid icon layer. It carries `span: { cols: 2 }` from its previous grid. Aim for column 0 with column 1 already occupied. Desktop projects minimized windows as single-cell icons by stripping their span, but forwards the incoming insertItem unchanged to grid's cell hit-test. Grid refuses the otherwise free target cell because the original span overlaps column 1.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts, src/layout/forward.ts
- size: function
- cause: incoming drop item bypasses the icon projection
- confidence: sure

## Mirroring discards a stepped seam's pointer grab offset
- where: src/layout/desktop/mirror.ts:101 (flipEvent)
- scenario: Use a horizontal strip with `step: 8` for a top-right icon layer and grab a seam 5px away from its center in the padded hit area. The React handle supplies grabOffset so strip can round the seam center to the nearest step. Desktop mirrors the point but drops the offset. The seam can jump by a whole step while barely moving the pointer. Forwarding the offset with its mirrored axis negated keeps the seam under the original grab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mirrored payload is rebuilt from only deltas and point
- confidence: sure

## Mirrored gestures leave the layout pointer in desktop coordinates
- where: src/layout/desktop/mirror.ts:108 (flipEvent)
- scenario: Use a pointer-dependent warp around a resizable strip as a top-right icon layer. The desktop mirrors the layout pointer to draw the warped seam. On a subsequent drag, warp uses event.layoutPointer to invert the gesture but receives the original desktop point. It can invert through a different deformation from the one that drew the handle, giving the strip the wrong delta or point.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: event layoutPointer bypasses the coordinate transform
- confidence: sure

## Mirroring a stack moves the body but leaves its tab coordinates behind
- where: src/layout/desktop/mirror.ts:82 (flipResult)
- scenario: Wrap a stack with a 30px top tab band in a 300px-high desktop with `iconFrom: 'bottom-left'`. The mirrored stack body occupies y=0 through y=270. The stack's bandY channel still says y=0, so a host following the documented channel draws its tab strip over the body instead of at y=270. Stacked tab rects have the same mismatch.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts, src/layout-types.ts
- size: design
- cause: geometry carried as channels has no mirror transform
- confidence: sure

## A west-edge resize can move the east edge of an oversized clamped window
- where: src/layout/desktop/resize.ts:42 (edgeRange)
- scenario: Show a 400px-wide window in a 300px-wide desktop with `clamp: 'all'`. The window is pinned at x=0. The west handle advertises positive travel and accepts a 20px drag. Dispatch saves x=20 and width=380, but layout clamps x back to 0. The grabbed edge stays put while the opposite edge moves from x=400 to x=380. The advertised range and resize result need to agree with where the window can actually be placed.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop/layout.ts
- size: design
- cause: edge bounds omit the clamp applied to the resulting window
- confidence: sure

## A minimized window disappears into a zero-width icon under the default strip
- where: src/layout/desktop/place.ts:59 (layers), src/layout/desktop/layout.ts:93 (composeDesktop)
- scenario: Use `desktopStrategy(stripStrategy)` with `minimize: 'icon'` and a minimize control. Minimize the only window. Desktop supplies the configured 64px icon width only as a natural measurement, with no sizing hint. The default horizontal strip ignores that measurement and assigns the icon width zero. Desktop counts the zero-width placement as an icon slot and draws a zero-width restore button instead of a visible icon or shaded window.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: icon projection supplies size only through the measurement field
- confidence: sure

## Files read

src/layout/desktop/config.ts  
src/layout/desktop/dispatch.ts  
src/layout/desktop/index.ts  
src/layout/desktop/layout.ts  
src/layout/desktop/mirror.ts  
src/layout/desktop/place.ts  
src/layout/desktop/resize.ts  
src/layout/desktop/strategy.ts

<!-- done: 10 findings, files read: 8 -->
