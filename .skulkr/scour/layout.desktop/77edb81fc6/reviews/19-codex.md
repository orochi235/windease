## Shading a window can move it and its move-locked neighbors
- where: src/layout/desktop/dispatch.ts:221 (dispatchDesktop)
- scenario: In a 300×300 desktop with wrap enabled and the default 24px cascade, put three implicitly positioned windows of heights 80, 290, and 80 in order. The middle window wraps to (0,0) and the last window shows at (24,24). Lock the last window's movement and minimize the middle one in shade mode. Its 28px title now fits the second slot, so the middle window jumps to (24,24) and the locked last window jumps to (48,48). Shading should roll up the middle window in place and preserve the locked neighbor's position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: minimize preserves cascade positions only in icon mode and excludes the toggled window
- confidence: sure

## A clamped shaded window can jump down when minimized
- where: src/layout/desktop/place.ts:101 (placeWindows)
- scenario: With clamp 'all' in a 300px-high desktop, a 100px-high window saved at y=270 shows at y=200. Clicking Minimize in shade mode shrinks it to 28px with the same requested y. The strategy clamps again and draws the shade at y=270. The title bar should stay at y=200 when the window rolls up in place.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: shade height changes the clamp limit while the requested position stays beyond it
- confidence: sure

## An incoming icon preview disappears when the caller supplies it through insertItem
- where: src/layout/desktop/layout.ts:69 (desktopGeometry)
- scenario: Call desktopStrategy(gridStrategy).layout with the resident icons in items and an arriving item with placement.icon=true in preview.insertItem, along with a free preview.cell. This is the direct layout call supported by LayoutPreview and gridStrategy. Desktop searches only the resident icons for the arrival and drops the whole preview when it is absent. The grid should receive the arriving icon and show it in the requested cell.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview routing only recognizes an already inserted item
- confidence: sure

## Requiring grid drop cells also rejects drops of ordinary desktop windows
- where: src/layout/desktop/strategy.ts:188 (desktopStrategy.cellAt)
- scenario: Use desktopStrategy(gridStrategy) with container.config.drop={cell:true,fit:'refuse'}. Drag an ordinary window in from another container. Desktop's cellAt returns undefined for the window, which useDropIntentTarget interprets as a failed mandatory cell lookup. The incoming window should use ordinary insertion, signaled by null, while icons still go through the grid's cell rules.
- evidence: read
- severity: medium
- fix: src/layout/desktop.phase2.test.ts
- size: line
- cause: window insertion returns the invalid-cell sentinel
- confidence: sure

## Shaded windows are classified as icons for docking when the desktop has no icon layer
- where: src/layout/desktop/strategy.ts:156 (desktopStrategy.float)
- scenario: Tear a tab into desktopStrategy() configured with minimize 'icon' and minimize the resulting window. With no inner strategy it shades, and its title stays on the desktop. Drag it into a stack with tear 'float'. The drag engine asks the source strategy's floats hook whether to dock it, but the hook answers false, so the ordinary move leaves its desktop x/y and tear size record behind. Docking the shaded window should clear its desktop coordinates and restore its previous preferred size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the float hook classifies by minimize mode without checking for an icon layer
- confidence: sure

## A forwarded restore can shift the outer desktop's move-locked windows
- where: src/layout/desktop/strategy.ts:111 (desktopStrategy.dispatchAffordance)
- scenario: Wrap desktopStrategy() in another desktopStrategy and configure the outer desktop with minimize 'icon' and inner.controls=['minimize']. Put an implicitly positioned minimized window first and a move-locked open window second. The inner desktop shades the projected icon and emits the only restore button. Clicking it clears minimized through the forwarded dispatch, moving the first window into the outer cascade and shifting the locked window from (0,0) to (24,24). The outer desktop should preserve the locked window's position as it does for its own Restore button.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: forwarded placement changes skip the outer cascade-preservation step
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
