## A south resize stops early on a move-locked, bar-clamped window
- where: src/layout/desktop/resize.ts:74 (edgeRange)
- scenario: On a 400×300 desktop with bar clamp and a 22px title band, put a 100px-tall move-locked window at stored y=290. It displays at y=278. With minSize.h=12, dragging its south edge up to y=290 should leave a 12px-tall window at y=278, where its title still fits and its position stays locked. The resize and its reported minimum both stop at y=300, leaving a 22px window.
- evidence: read
- severity: medium
- size: line
- cause: whole-window clamp bound applied to title-band clamp
- confidence: sure

## A trailing resize edge cannot shrink while it is past the top or left border
- where: src/layout/desktop/resize.ts:77 (edgeRange)
- scenario: Drag an unclamped 100px-wide resizable window to x=-110 in the default scroll mode, then scroll left to reach its east handle at x=-10. Dragging that handle to x=-20 should shrink the window to 90px and keep the west edge fixed. The reported minimum equals the current edge position and the resize is ignored. The same happens to the south handle above the desktop.
- evidence: read
- severity: low
- size: line
- cause: zero lower bound on an already overflowing trailing edge
- confidence: sure

## Restoring an unmoved wrapped shade leaves the window out of the cascade
- where: src/layout/desktop/dispatch.ts:130 (holdMinimizedWindows)
- scenario: On a 400×300 desktop with wrap and Minimize controls, place three implicit windows with heights 80, 290 and 80. The second wraps to (0,0) and the third is at (24,24). Minimizing the second writes explicit (0,0) to keep the shade in place but saves no shade position record. Restore it without moving it and enlarge the desktop to 400×400. The second window stays at (0,0) and the third at (24,24), where the original cascade would place them at (24,24) and (48,48).
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts
- size: design
- cause: temporary shade record cannot represent prior implicit coordinates
- confidence: sure

## Minimized icons lose their node kind in the wrapped strategy
- where: src/layout/desktop/place.ts:56 (projectIcon)
- scenario: Wrap a typed icon strategy that groups icons by LayoutItem.kind and minimize a node registered with kind 'mail'. The wrapper receives undefined for that item's kind and puts it in the fallback group. Marking the same node as an explicit icon preserves 'mail'. Iconification should substitute icon geometry while retaining the source node's kind.
- evidence: read
- severity: low
- size: line
- cause: icon projection omits kind
- confidence: sure

## A direct arrival preview ignores the order resolved around pinned children
- where: src/layout/desktop/layout.ts:59 (desktopGeometry)
- scenario: Call layout with resident windows [A, B], a pinned B at slot 1, and a direct arrival C carrying insertIndex: 0 and insertOrder: ['C', 'B', 'A']. The fallback splice produces [C, A, B], so A and B preview in each other's cascade slots. The documented insertOrder records the pin-preserving order the committed layout uses.
- evidence: read
- severity: low
- fix: src/layout/preview-items.ts
- size: function
- cause: fallback preview splice ignores insertOrder
- confidence: sure

## A horizontal title drag can overwrite the saved vertical position when it unzooms
- where: src/layout/desktop/dispatch.ts:396 (dispatchDesktop)
- scenario: On a 400×400 desktop with clamp 'all', zoom a 100px-tall window whose maxSize.h is 200. With resize locked, drag the still-zoomed window down to y=180. Then unlock resize, shrink the desktop height to 300, and set the window's drag override to 'x'. The zoomed window now displays at y=100. A horizontal title drag restores its 100px height but also writes y=100 over the saved y=180, although at the restored height y=180 fits and the drag only permits changes on x.
- evidence: read
- severity: low
- size: line
- cause: unzoom patch writes both displayed coordinates regardless of drag axis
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

<!-- done: 6 findings, files read: 9 -->
