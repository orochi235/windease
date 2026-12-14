## Resizing a wrapped window from the east moves its opposite edge
- where: src/layout/desktop/dispatch.ts:80 (resizeWindow)
- scenario: With wrap enabled in a 400px-wide desktop, the second unpositioned window is 390px wide and wraps from its (24,24) slot to (0,0). Shrinking it by 20px with its east handle writes only its size. Now (24,24) fits, so the entire window jumps there instead of keeping the west edge at x=0. This also moves a window under lock.move.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: function
- cause: implicit cascade position recomputed after resize
- confidence: sure

## A reflected inner result leaves stack tab coordinates in the original corner
- where: src/layout/desktop/mirror.ts:82 (flipResult)
- scenario: Wrap stackStrategy in desktopStrategy and use bottom-left icons. The stack's rects and affordances move to the reflected frame but its bandY and tabY channels stay at their original positions. A chrome using useStack draws the bands and tabs from those coordinates, so it shows them away from the mirrored stack.
- evidence: read
- severity: medium
- size: design
- cause: positional channels bypass the frame transform
- confidence: sure

## Mirrored stepped icon seams lose the pointer's grab offset
- where: src/layout/desktop/mirror.ts:104 (flipEvent)
- scenario: Use a horizontal strip with stepped resizing as the icon layer and set iconFrom to 'top-right'. Grab its seam a few pixels off center using the default padded handle. The React handle supplies grabOffset and strip subtracts it before snapping. Desktop drops the offset when reflecting the event, so a drag near a step threshold can snap at the wrong pointer position.
- evidence: read
- severity: medium
- size: function
- cause: reflected event drops the signed grab offset
- confidence: sure

## A pointer-driven icon warp receives its layout pointer in the wrong frame during a drag
- where: src/layout/desktop/mirror.ts:108 (flipEvent)
- scenario: Wrap a strip in a pointer-driven swell warp for the icon layer and set iconFrom to 'top-right'. Layout gives the warp the reflected pointer, but ContainerHost puts the original pointer on event.layoutPointer and flipEvent leaves it untouched. The warp inverts the seam drag around the unreflected pointer, so its delta and hit position disagree with the geometry on screen.
- evidence: read
- severity: low
- size: function
- cause: layoutPointer bypasses the event transform
- confidence: sure

## A shaded fallback makes zoom and resize use the wrong cascade position
- where: src/layout/desktop/dispatch.ts:99 (dispatchDesktop), src/layout/desktop/dispatch.ts:41 (resizeWindow)
- scenario: Use an icon grid with one slot occupied by an explicit icon, then put a minimized unpositioned window before an ordinary unpositioned window. The minimized window shades in the first cascade slot and the ordinary one displays at (24,24). Zoom then Restore puts the ordinary window at (0,0). Starting from the original layout, dragging its west edge 10px right writes x=10 and y=0 instead of x=34 and y=24. Both dispatch paths compute the window position without the shaded fallback that layout included.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: dispatch recomputes geometry from a different window list
- confidence: sure

## North-edge resize moves the opposite edge under title-band clamping
- where: src/layout/desktop/resize.ts:62 (edgeRange)
- scenario: With clamp 'bar', handleSize 22 and a 300px-high desktop, a window at y=270 with height 100 shows down to y=370. Drag the north edge down 30px. Dispatch computes y=300 and height 70, but layout clamps y to 278. The handle stops early and the south edge jumps to y=348 even though the gesture only moved the north edge.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop/place.ts
- size: function
- cause: resize bounds omit the reachable title-band position
- confidence: sure

## A grid cell drop on a minimized window previews a cell that it never occupies
- where: src/layout/desktop/place.ts:66 (layers)
- scenario: Enable cell drops on a desktop with an inner three-column grid and minimize its first window to an icon. Drag that icon from column 0 to the empty column 2. The preview grid applies the requested cell after projection, but the next regular layout discards the cell the drop stored on the window and flows the icon back into column 0.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/desktop/layout.ts
- size: design
- cause: grid cell state is projected away after commit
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

<!-- done: 7 findings, files read: 8 -->
