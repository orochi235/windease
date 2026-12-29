## A window wholly left of or above the desktop cannot shrink from its trailing edge
- where: src/layout/desktop/resize.ts:77 (edgeRange)
- scenario: With the documented scroll overflow, no clamp, and resizing enabled, put a 100px-wide window at x = -180. Scroll to the window and drag its right edge from -80 to -100. The minimum becomes -80 because the floor position is first raised to zero and then limited to the current edge. The window should shrink to 80px, well above the default 12px floor. The bottom edge behaves the same way above the desktop.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: line
- cause: trailing-edge minimum is floored at desktop origin
- confidence: sure

## A direct reorder preview of a fallback shade requires an otherwise optional flag
- where: src/layout/desktop/layout.ts:120 (desktopGeometry)
- scenario: Use desktopStrategy(gridStrategy) with minimize: 'icon', an inner maxItems of 1, one explicit icon occupying that slot, and one minimized window drawn as a shade. Pass the prospective resident row with a preview naming the shade, omitting the optional reorder flag and the incoming-only insertItem. The icon grid infers a resident reorder but cannot place the icon, and the desktop sets isPreview to false despite placing the fallback shade. The same reorder with reorder: true reports the shade preview.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: line
- cause: resident fallback requires explicit reorder flag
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
