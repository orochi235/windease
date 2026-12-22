## Resizing one edge of a zoomed window can snap the other dimension back to its old size
- where: src/layout/desktop/dispatch.ts:219 (resizeWindow)
- scenario: Zoom a window at 800×600, then shrink the viewport to 600×400. The active zoom renders at 600×400. Drag the east edge inward by 20 pixels. The resize clears the zoom record and writes width 580, but copies height 600 from the stored zoom size, so the window becomes 580×600. The east handle should leave the displayed height at 400.
- evidence: read
- severity: medium
- size: function
- cause: resize seeds the fixed size from stored zoom extents instead of displayed extents
- confidence: sure

## Dragging a resize-locked zoomed window can change its size
- where: src/layout/desktop/dispatch.ts:339 (dispatchDesktop)
- scenario: Zoom a draggable window at 800×600, shrink the viewport to 600×400, then set lock.resize on the window. Drag its title band 20 pixels to the right with clamping off. Its x changes, causing the zoom match to stop, and it jumps from the displayed 600×400 to the stored 800×600. The resize lock should let the title drag move the window while keeping its displayed size.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts, src/layout/desktop-controls.ts
- size: design
- cause: the zoom record depends on position equality and the locked drag leaves the stored dimensions stale
- confidence: sure

## A narrow window’s east handle drifts from the pointer during resizing
- where: src/layout/desktop/dispatch.ts:163 (gripDelta)
- scenario: Give a 20-pixel-wide window title dragging and east resizing with the default 6-pixel edge size. Grab the center of the east handle and move inward by 4 pixels. The width becomes 16 and the handle thickness changes from 5 to 4. On the next 1-pixel inward move, the live handle center is already half a pixel to the right of the grip, so the dispatch applies 1.5 pixels of resize. The edge should follow the 1-pixel pointer movement while away from its bounds.
- evidence: read
- severity: low
- size: function
- cause: the pointer offset is anchored to the center of a handle whose thickness changes with the dragged extent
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
