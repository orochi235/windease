## Restoring a saved shade can overwrite its requested position
- where: src/layout/desktop/dispatch.ts:113 (holdMinimizedWindows)
- scenario: Load a window with `minimized: true`, `y: 290`, height 100 and no shade position record in a 300px-high desktop with `clamp: 'all'` and the default 28px shade. The shade draws at y=272. Restoring would draw the full window at y=200, but the hold logic tries to preserve the shade's drawn position and writes y=272 into placement. The window still draws at y=200 and later opens at y=272 on a larger viewport, losing its saved y=290 merely by restoring.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: shade-position hold applied to restore
- confidence: sure

## An ordinary window can make a newly dropped icon land on the wrong page
- where: src/layout/desktop/strategy.ts:218 (desktopStrategy.land)
- scenario: Wrap an assigned page strategy with the desktop and display icon page 1. Remove its last icon while leaving a normal window carrying `placement.page: 1` from an earlier container. The icon layer now displays page 0 because its saved page is clamped against the icon subset. Drop an explicit icon into that desktop. The landing hook still passes the ordinary window in `items` to the page strategy, which counts it as evidence that page 1 exists and assigns the icon to page 1. The drop should land on the displayed page 0.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts
- size: function
- cause: arrival IDs filtered without filtering the landing row
- confidence: sure

## Minimizing a wrapped cascade window can permanently remove its cascade slot
- where: src/layout/desktop/dispatch.ts:136 (holdMinimizedWindows)
- scenario: In a 300×110 desktop with `wrap: true`, default cascade and shade sizes, and Minimize enabled, use successive unsited 100×80, 100×100 and 100×80 windows. The second wraps to (0,0) when open, but would fit at (24,24) when shaded. Minimizing writes (0,0) to hold it in place and creates no restore record because it had no explicit coordinates. Restoring leaves those coordinates stored. On a taller viewport its old cascade slot is lost, and subsequent windows cascade as though it were manually positioned.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop-controls.ts
- size: design
- cause: temporary shade hold cannot record an implicit prior position
- confidence: sure

## A rejected incoming icon still appears as a shade in the desktop preview
- where: src/layout/desktop/layout.ts:100 (desktopGeometry)
- scenario: Directly preview an incoming minimized window with a 100×80 natural size using `desktopStrategy(gridStrategy)`, `minimize: 'icon'`, and `inner: { maxItems: 1 }` when an explicit icon already fills the grid. Supply the incoming window via `preview.insertItem` and set `reorder: false`. The grid rejects it and returns the original placements with `isPreview: false`. Desktop treats the rejected arrival as an existing window displaced by icon capacity, inserts a shade into the returned placements, and gives it a cascade slot that can displace existing windows. The rejected preview should return the current layout.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: rejected preview arrival treated as a resident icon overflow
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

<!-- done: 4 findings, files read: 9 -->
