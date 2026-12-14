## A resize can move a window with lock.move
- where: src/layout/desktop/dispatch.ts:80 (resizeWindow)
- scenario: With clamp set to `all`, a move-locked window stored at x=400 can be displayed at x=300 after its viewport shrinks. Dragging its south edge writes x=300 to placement despite changing only height. When the viewport grows again, the window stays at x=300 instead of recovering its locked x=400.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: clamp compensation bypasses the move lock
- confidence: sure

## An earlier shaded fallback makes resize and zoom use the wrong cascade coordinates
- where: src/layout/desktop/dispatch.ts:41 (resizeWindow), src/layout/desktop/dispatch.ts:100 (dispatchDesktop)
- scenario: With a full one-slot icon grid, put an unpositioned minimized window before an unpositioned normal window, both sized and visible. The minimized window falls back to a shade at (0,0), so the normal window shows at (24,24). Resize and zoom recompute placement with the shade omitted. A west-edge drag anchors to the wrong right edge, and a zoom followed by restore brings the normal window back at (0,0).
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop/layout.ts
- size: function
- cause: dispatch and layout use different window lists
- confidence: sure

## A right-edge resize can make a wrapped window jump to another cascade slot
- where: src/layout/desktop/dispatch.ts:77 (resizeWindow)
- scenario: In a 300px-wide desktop with wrap enabled and the default 24px cascade, place a second unpositioned window with width 280px. It wraps to x=0. Shrink its right edge by 10px. The handler writes only width, and the next layout puts it at x=24 because 24+270 now fits. The right edge moves right by 14px despite being dragged left by 10px, and the opposite edge moves as well.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop/place.ts
- size: function
- cause: resizing changes wrap eligibility without preserving the displayed origin
- confidence: sure

## Mirroring drops the initial grab offset for a stepped seam
- where: src/layout/desktop/mirror.ts:104 (flipEvent)
- scenario: Wrap a stepped horizontal strip in a desktop with iconFrom set to top-right. Grab a seam a few pixels away from its center within the normal pointer hit padding. The React handle supplies grabOffset, but flipEvent drops it. The strip snaps from the mirrored pointer itself, so the seam can cross a step boundary early or late depending on which part of the handle was grabbed.
- evidence: read
- severity: medium
- fix: src/layout/desktop/mirror.ts
- size: line
- cause: mirrored event rebuild omits a positional payload field
- confidence: sure

## Mirrored pointer-driven layouts get a different pointer when dispatching a gesture
- where: src/layout/desktop/mirror.ts:108 (flipEvent)
- scenario: Use a swell warp over the desktop's icon layout and mirror the icons to the right. Layout passes the flipped pointer to the warp, but gesture dispatch leaves event.layoutPointer in the desktop frame. The warp uses that field to invert the drag, so it can invert against different geometry from the one that drew the affordance.
- evidence: read
- severity: medium
- fix: src/layout/desktop/mirror.ts
- size: line
- cause: the event's layout pointer is left in the outer coordinate frame
- confidence: sure

## A grid cell probe uses a minimized window's full span when dropping it from another parent
- where: src/layout/desktop/strategy.ts:145 (desktopStrategy)
- scenario: Drag a minimized window carrying span.cols=2 into the middle cell of a three-column desktop's icon grid with minimize set to icon and cell drops enabled. The external insertItem reaches grid cellAt with the original span so the probe refuses the cell when the cell immediately to its right is occupied. Desktop layout projects the same window as a one-cell icon by removing span, so the cell would fit.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/desktop/place.ts
- size: function
- cause: incoming cell probes bypass icon projection
- confidence: sure

## Cell drops on minimized icons preview the target but lose it after commit
- where: src/layout/desktop/place.ts:66 (layers)
- scenario: Drop a minimized window with no span into an empty non-leading cell of a desktop grid with cell drops enabled. Grid preview assigns the requested cell and the drop commits that cell to placement. The next desktop layout deletes cell from the projected icon, so the window jumps to the first available cell.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts, src/layout/desktop/strategy.ts
- size: design
- cause: cell drops are exposed for icons whose committed cell is discarded
- confidence: sure

## Mirroring a stack leaves its tab geometry on the opposite side from its contents
- where: src/layout/desktop/mirror.ts:83 (flipResult)
- scenario: Use a top-tab stack as the icon layer and set iconFrom to bottom-left. In a 300px-high desktop, a 30px top tab band reserves space at the bottom of the mirrored layout. The bandY channel stays at 0, so a host drawing the tabs from the advertised channels draws them over the body at the top and leaves the reserved bottom band empty.
- evidence: read
- severity: low
- fix: src/layout/desktop/mirror.ts, src/layout/stack.ts
- size: design
- cause: coordinate-bearing channels are passed through in the inner frame
- confidence: sure

## A clamped oversized window resizes from the opposite edge
- where: src/layout/desktop/resize.ts:62 (edgeRange)
- scenario: In a 400px-wide desktop with clamp set to all, a 500px-wide window displays at x=0. Its west handle advertises that it can move right and dispatch accepts a 50px inward drag, writing x=50 and width=450. The next layout clamps x back to 0 while the window remains oversized. The west handle stays put and the east edge moves from 500 to 450, though a west resize is meant to hold the east edge fixed.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts, src/layout/desktop/dispatch.ts, src/layout/desktop/place.ts
- size: design
- cause: resize travel allows positions that layout immediately overrides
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

<!-- done: 9 findings, files read: 8 -->
