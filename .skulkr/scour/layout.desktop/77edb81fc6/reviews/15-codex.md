## Minimizing a window to an icon moves its move-locked cascade neighbors
- where: src/layout/desktop/dispatch.ts:233 (dispatchDesktop)
- scenario: Use an accepting icon strategy, minimize: 'icon', and two unpositioned windows A and B with 24px cascade spacing. Lock B against moving. Clicking A's minimize control removes A from the window cascade and B jumps from (24, 24) to (0, 0). The minimize path should preserve B's shown position, as desktop drag, resize, zoom and depth changes do.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: minimize bypasses cascade preservation
- confidence: sure

## A pinned end window can make the depth control do nothing despite free slots
- where: src/layout/desktop/dispatch.ts:197 (dispatchDesktop)
- scenario: In one layer the order is [Pinned, Middle, Front], with Pinned holding slot 0. Clicking Front's depth control walks off the beginning of the list and leaves Front on top. It can put Front behind Middle by using slot 1 and still preserve Pinned's slot. The same failure occurs in reverse with a pinned last slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pinned-slot search only looks past the target
- confidence: sure

## The default resize floor can prevent reaching an explicit maximum size
- where: src/layout/desktop/resize.ts:65 (edgeRange)
- scenario: A 24px-wide window has hints.maxSize.w of 10, no minimum width, and the default 6px edge size. Dragging the east edge inward stops at 12px, leaving the window above its declared maximum. The implicit floor should yield so the window can reach 10px.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the implicit floor can exceed the explicit cap
- confidence: sure

## Focus raise misses the cascade position of windows shaded by icon fallback
- where: src/layout/desktop/strategy.ts:165 (hasImplicitPosition)
- scenario: Configure a one-slot grid icon layer and fill it with an explicit icon. A second item is a move-locked, unpositioned, minimized window, so it shades as the first cascade window. Raising that window past an ordinary unpositioned window makes it jump to the second cascade slot. The host's raise preservation skips it because hasImplicitPosition treats it as an icon even though the layout displays it as a window. The same mismatch occurs with minimize: 'icon' and no inner strategy.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: implicit-position detection ignores shade fallback
- confidence: sure

## Mirrored handles retain the original pointer distances to their bury limits
- where: src/layout/desktop/mirror.ts:69 (flipAffordance)
- scenario: Use a Warp-wrapped horizontal strip as the icon layer with a bury-enabled seam 30px from one limit and 90px from the other. With iconFrom: 'top-right', the desktop swaps the limits and what each limit buries, but the pointer gesture still consumes the original 30px/90px distances. It can arm on the longer side before the seam has reached its limit and arm late on the shorter side.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: buryTravel is not swapped with the bounds
- confidence: sure

## Corner hit boxes can eliminate enabled edge resize handles
- where: src/layout/desktop/resize.ts:103 (edgeRect)
- scenario: A 20×80 window with resizable: true, the default 6px edge size, and no title drag gives its two north corners 10px width each. The north edge is dropped because its remaining width is zero. The south edge goes missing too, including both edges' independent keyboard handles and bounds. The enabled edges need room alongside the corner targets.
- evidence: read
- severity: low
- fix:
- size: function
- cause: corner allocation consumes the full edge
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

<!-- done: 6 findings, files read: 8 -->
