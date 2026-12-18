## A bar-clamped window with movement locked cannot shrink from the bottom

- where: src/layout/desktop/resize.ts:74 (edgeRange)
- scenario: In a 300px-high desktop with `clamp: 'bar'`, a 22px title band, and a resizable, move-locked window requested at y=290 with height 100, the window shows at y=278. Drag the south edge up 20px. Its advertised minimum equals its current edge and dispatch leaves it at height 100. Height 80 would leave the title band and locked top at exactly the same y=278.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: south-edge anchor assumes full-height clamping
- confidence: sure

## Shading a cascaded window can move a locked neighbor

- where: src/layout/desktop/dispatch.ts:221 (dispatchDesktop)
- scenario: Use a 300px-high desktop with `wrap: true`, the default 24px cascade, and minimize controls in shade mode. Give three implicitly positioned windows heights 80, 290, and 80, and lock the third window's movement. The second wraps back to (0,0), leaving the third at (24,24). Shade the second. It now fits at (24,24) and the third jumps to (48,48) despite its move lock. The existing hold logic preserves locked peers only for icon-mode toggles.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: cascade holds gated on icon minimization
- confidence: sure

## The desktop configuration described in Concepts silently drops resize and clipping

- where: src/layout/desktop/strategy.ts:91 (desktopStrategy)
- scenario: Configure a desktop with `{ resize: true, overflow: 'clip' }` as directed by the desktopStrategy entry in docs/concepts.md. A window extending beyond the viewport still reports overflow and receives no resize handles. The desktop only reads the current keys `resizable` and `overflowMode`, as documented in the README.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: stale option names in Concepts
- confidence: sure

## Strict icon cell drops also reject ordinary windows

- where: src/layout/desktop/strategy.ts:188 (desktopStrategy.cellAt)
- scenario: Wrap a grid and set the desktop's `drop: { cell: true, fit: 'refuse' }` to require icons to fit their target cells. Drag an ordinary window into it. The desktop's acceptance hook exempts the window from icon capacity, but its cell hook returns the invalid-cell sentinel `undefined`. The React drop target rejects the drop before ordinary insertion. The hook contract uses `null` to select ordinary insertion for a child that does not use cells.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: invalid-cell sentinel used for ordinary insertion
- confidence: sure

## Docking a shaded window out of a desktop without an icon strategy retains its float metadata

- where: src/layout/desktop/strategy.ts:156 (desktopStrategy.float.floats)
- scenario: Tear a tab into a bare `desktopStrategy()` configured with `minimize: 'icon'`, minimize it, then drag the shade into a tear-enabled stack. With no icon strategy, the desktop continues to display a free-positioned shade. The float predicate calls it an icon anyway. The drag engine omits the source float strategy when docking, so the former desktop coordinates and the tear's preferred-size replacement survive in the stack instead of being cleared and restored.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: function
- cause: float predicate ignores absence of an icon layer
- confidence: sure

## Floating a tab with carried icon placement does not put it at the requested point

- where: src/layout/desktop/strategy.ts:164 (desktopStrategy.float.place)
- scenario: Move a desktop icon into a stack with `store.moveNode`, which carries the placement bag, then use `floatNode` to tear it into a desktop at (120,80). The float hook writes x/y but leaves `icon: true`. A desktop with a shelf still tiles the item on the shelf, and a bare desktop leaves it unplaced. The float hook promises a free placement at the supplied point. Carried `minimized: true` under icon mode can likewise put the torn tab back in the icon layer.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: explicit float does not reconcile icon classification
- confidence: sure

## A desktop suppresses the inner preview for an incoming icon supplied through insertItem

- where: src/layout/desktop/layout.ts:69 (desktopGeometry)
- scenario: Call `desktopStrategy(gridStrategy).layout` to preview an incoming explicit icon using `preview.insertItem`, with the resident icons in `items` and a target `preview.cell`. A grid can lay out that incoming item through the public preview field. The desktop only looks for `insertId` among resident icons and calls the grid without a preview, so the new icon never appears in the preview cell.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: icon preview routing only checks items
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

<!-- done: 7 findings, files read: 9 -->
