## Resizing one edge after a viewport change snaps the untouched axis back to the original zoom size
- where: src/layout/desktop/dispatch.ts:219 (resizeWindow)
- scenario: Zoom a resizable window in an 800×600 desktop, then shrink the viewport to 700×500. Layout now draws the zoomed window at 700×500. Drag its east edge inward by 20px. The dispatch clears zoom and writes width 680 but keeps the stored height of 600 from the original zoom, so the bottom edge jumps 100px and overflows. The untouched edge should stay at 500.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize seeds size from stored zoom dimensions
- confidence: sure

## Dragging a resize-locked zoomed window can change its rendered size
- where: src/layout/desktop/dispatch.ts:339 (dispatchDesktop)
- scenario: With title dragging enabled and no clamp, zoom a window at 800×600, set its resize lock, and shrink the desktop to 700×500. The zoomed window shows at 700×500. Drag its title right by 8px. The coordinate write invalidates the active zoom record and layout falls back to the stored 800×600 size, so a move-only gesture grows the window despite the resize lock. Its displayed extent should stay at 700×500.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts, src/layout/desktop-controls.ts
- size: design
- cause: moving invalidates viewport-relative zoom sizing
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
<!-- done: 2 findings, files read: 9 -->
