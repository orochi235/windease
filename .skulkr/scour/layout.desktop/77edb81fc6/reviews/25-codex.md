## Resizing one edge of a zoomed window can resize the other axis
- where: src/layout/desktop/dispatch.ts:219 (resizeWindow)
- scenario: Zoom a window at an 800×600 desktop, then enlarge the desktop to 800×700. The zoomed window follows the viewport to 800×700. Drag only the east edge inward. The patch clears the zoom record and retains the old stored height of 600px, so the south edge jumps upward by 100px even though the drag only changed width.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: resize seeds the new size from placement instead of the displayed zoom rect
- confidence: sure

## Title dragging can resize a zoomed window under lock.resize
- where: src/layout/desktop/dispatch.ts:336 (dispatchDesktop)
- scenario: Zoom a window at an 800×600 desktop, set its resize lock, then shrink the viewport to 700×500. Layout displays the window at 700×500 while its stored size is still 800×600. Drag the title band horizontally with clamping off. The drag writes x, making the zoom record inactive, so the window snaps to 800×600. The resize lock should leave the displayed dimensions at 700×500 through a move.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts, src/layout/desktop-controls.ts
- size: design
- cause: position edits invalidate viewport-relative sizing even when unzoom is refused
- confidence: sure

## Narrow resize handles drift when the pointer moves along the edge
- where: src/layout/desktop/dispatch.ts:163 (gripDelta)
- scenario: Start with a 16px-wide window with title dragging and east-edge resizing enabled. Grab the center of the 4px-wide east handle at x=14 and move horizontally to x=18. Width becomes 20px and the new 5px-wide handle is centered at x=17.5. Once that rect is current, move the pointer vertically at x=18. The east-only resize applies another 0.5px of width because it chases the handle center, although the pointer did not move horizontally.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: pointer travel uses a moving handle center in addition to the moving edge
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize-edge.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 3 findings, files read: 9 -->
