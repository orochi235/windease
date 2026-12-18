## The documented desktop resize and overflow keys are ignored
- where: src/layout/desktop/strategy.ts:91 (desktopStrategy)
- scenario: Configure `resize: true` and `overflow: 'clip'` as listed in docs/concepts.md, then place a window partly offscreen → it has no resize handles and the layout still reports overflow. The strategy checks `resizable` and `overflowMode` instead.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: stale config names
- confidence: sure

## Shaded windows are classified as icons when there is no icon strategy
- where: src/layout/desktop/strategy.ts:156 (desktopStrategy float hooks)
- scenario: With `desktopStrategy()` and `minimize: 'icon'`, minimize an ordinary cascaded window, then wrap it using a split. Layout still treats it as a window, but both float hooks report false. The slot replacement in `prepareFloatSlot` skips capturing the displayed coordinates and window size for the replacement group.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: function
- cause: icon predicate ignores whether an inner strategy exists
- confidence: sure

## Shading a window can move a locked window later in the cascade
- where: src/layout/desktop/dispatch.ts:221 (dispatchDesktop)
- scenario: Use a 300×300 desktop with `wrap: true`, `minimize: 'shade'`, and minimize controls. Put three 100px-wide implicit windows A, B, C in that order, with B 290px tall and C move-locked. B initially wraps to y=0, so C is at y=24. Click B's minimize control → B now fits at y=24 and moves C to y=48. The minimize path for icon mode preserves locked cascade positions, but the shade path applies the toggle without checking them.
- evidence: read
- severity: medium
- size: function
- cause: cascade holds gated on icon mode
- confidence: sure

## Requiring a grid cell for icons also rejects ordinary window drops
- where: src/layout/desktop/strategy.ts:188 (desktopStrategy cellAt)
- scenario: Configure `desktopStrategy(gridStrategy)` with `drop: { cell: true, fit: 'refuse' }` and drag an ordinary window into it. `canAccept` allows the window independently of icon capacity, but `cellAt` returns undefined. The React drop target reads undefined as an invalid required cell and rejects the window. It needs the null answer for ordinary insertion.
- evidence: read
- severity: medium
- size: line
- cause: ordinary insertion encoded as invalid cell
- confidence: sure

## A headless incoming icon preview is dropped unless the caller has already inserted it
- where: src/layout/desktop/layout.ts:69 (desktopGeometry)
- scenario: Call `desktopStrategy(gridStrategy).layout` for a cross-container icon arrival with the current resident items and `preview: { insertId: 'new', insertItem: incomingIcon, cell: { col: 1, row: 0 }, cursor: point }`. The direct layout API lets grid place a missing arrival from `insertItem`, but desktop discards the preview because the icon is absent from its current items. The incoming cell stays empty.
- evidence: read
- severity: medium
- size: function
- cause: preview routing checks only resident icons
- confidence: sure

## An inner icon handle with an explicit paint depth can cover a foreground window
- where: src/layout/desktop/layout.ts:142 (composeDesktop)
- scenario: Wrap a custom icon strategy that returns an overlapping click handle with `rect.z: 0` and `paintDepth: 10`. Desktop gives the first foreground window depth 2, while the shipped affordance renderer uses the explicit depth 10 for the handle. Clicking the overlapping part of the window can activate the icon control.
- evidence: read
- severity: low
- size: line
- cause: layer ceiling ignores explicit affordance paint depth
- confidence: sure

## Icon navigation can suppress directional focus between windows
- where: src/layout/desktop/strategy.ts:52 (desktopStrategy)
- scenario: Wrap an icon strategy whose directional navigator returns null when there is no matching icon neighbor. Focus a floating window with another floating window to its right and press Right. Desktop calls the icon navigator with the floating window's ID and an icon-only item list. Its null answer suppresses geometric navigation, so focus cannot move to the neighboring window.
- evidence: read
- severity: low
- size: function
- cause: forwarded navigation ignores which layer owns the source
- confidence: sure

## The concepts guide gives the wrong stacking rule for ranked desktop windows
- where: src/layout/desktop/place.ts:129 (placeWindows)
- scenario: Give the first of two overlapping windows rank 5 and leave the second unranked. The concepts guide says desktop uses item order and placed parents ignore rank, so it predicts the second window on top. The first window paints on top, and raising the second uses a rank patch without changing child order.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: function
- cause: stacking guide predates desktop paint rank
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

<!-- done: 8 findings, files read: 9 -->
