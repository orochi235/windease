## Resizing a zoomed window after a viewport change snaps back its untouched dimension
- where: src/layout/desktop/dispatch.ts:219 (resizeWindow)
- scenario: Zoom a window in an 800×600 desktop, then shrink the desktop to 700×500. The zoomed window renders at 700×500. Drag its east edge left to width 650. Resize clears zoom and retains the stored height of 600, so an east-only drag also grows the bottom by 100 pixels. The height should stay at the displayed 500.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: line
- cause: resize seeds the new size from the stored zoom dimensions
- confidence: sure

## A title drag can resize a zoomed window with resize locked
- where: src/layout/desktop/dispatch.ts:340 (dispatchDesktop)
- scenario: Zoom a window at 800×600, resize the desktop to 700×500, then enable the window's resize lock and drag its title band. The drag updates the position, invalidating the zoom record's coordinate match. Layout switches from the current 700×500 zoom geometry to the stored 800×600 placement size. The window should move at its displayed size.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts, src/layout/desktop-controls.ts
- size: function
- cause: position changes invalidate viewport-dependent zoom sizing
- confidence: sure

## A resize grip that changes thickness drifts from the pointer
- where: src/layout/desktop/dispatch.ts:168 (gripDelta)
- scenario: On an east-only resize handle with edgeSize 20 and minSize.w 8, press the handle center of a 40px-wide panel and drag 8px left. The resulting 32px-wide panel has a 16px-thick handle, whose center moved only 6px left. Move the pointer 1px right. Dispatch measures it as 1px left of the new center and shrinks the panel again. The edge should follow the pointer's reversal when it is away from its bounds.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: pointer travel is measured from a handle center that shifts relative to its edge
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
