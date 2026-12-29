## Minimize and restore can permanently take a window out of the cascade
- where: src/layout/desktop/dispatch.ts:130 (holdMinimizedWindows)
- scenario: In a 300×300 desktop with wrap and minimize controls, put three implicitly positioned windows of heights 80, 290, and 80 in order. The second wraps to (0, 0) and the third starts at (24, 24). Minimizing the second writes explicit (0, 0) to keep its shade in place. Restoring leaves those coordinates in place because no shade record was written. If the desktop then grows to 400px tall, the second window stays at (0, 0) and the third stays at (24, 24). With the original implicit placement restored, they would cascade to (24, 24) and (48, 48).
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts
- size: function
- cause: temporary position record cannot represent implicit coordinates
- confidence: sure

## Iconifying a window drops its node kind from the inner strategy's input
- where: src/layout/desktop/place.ts:56 (projectIcon)
- scenario: Give a node kind 'mail' and use an inner strategy that groups mail icons in a separate row by LayoutItem.kind. An authored icon retains its kind and goes to the mail row. Minimizing a mail window with minimize 'icon' projects it into the same inner strategy with kind undefined, so it goes to the default row. Its size changes when projected, but its node kind should still be 'mail'.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: icon projection omits kind
- confidence: sure

## A desktop without an icon layer accepts drops it cannot display
- where: src/layout/desktop/strategy.ts:233 (desktopStrategy)
- scenario: Drag an authored icon with placement.icon true from desktopStrategy(gridStrategy) onto a bare desktopStrategy() with no custom acceptance policy. The icon bypasses the window acceptance branch and the absent inner hook defaults to true. The destination accepts the move and then reports the icon unplaced, so it disappears from both desktops. The destination should refuse the incoming icon when it has no layer that can display it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing inner strategy defaults to accepting icons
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
