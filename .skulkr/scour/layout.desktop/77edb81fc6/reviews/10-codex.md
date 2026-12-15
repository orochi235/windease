## Depth toggling can turn a visible shaded window back into an icon
- where: src/layout/desktop/dispatch.ts:154 (dispatchDesktop)
- scenario: Use desktop(grid) with minimize: 'icon', maxItems: 1, and child order [open window, icon, minimized window]. The icon takes the single cell and the minimized window appears as a shade. Click the shade's depth control to send it behind the open window. Reordering to [minimized window, open window, icon] gives the grid cell to the minimized window and displaces the original icon. A stacking control should leave both windows in their existing layers.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: design
- cause: window depth and icon admission share the same order
- confidence: sure

## Depth controls stall when a pinned peer occupies the last slot
- where: src/layout/desktop/dispatch.ts:150 (dispatchDesktop)
- scenario: With three overlapping windows A, B, C and C pinned at the front, click A's depth control. The scan advances past the end and the click does nothing, even though A can move ahead of B while C keeps its held slot. The store's normal raise resolves that same pin to the last free slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pin scan has no fallback to the closest reachable slot
- confidence: sure

## A depth click can throw after its cascade writes have committed
- where: src/layout/desktop/dispatch.ts:165 (dispatchDesktop)
- scenario: Cascade two windows and set move locks on both. Register a node.placementChanged listener that unregisters the front window when its position is first made explicit. Click that window's depth control. The holding writes emit synchronously, so the listener removes the target before reorderInParent runs. The reorder throws for the missing node and the other window is left with an explicit position because transact does not roll back.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: synchronous placement events invalidate the preflight before reorder
- confidence: sure

## An east-edge resize can move the left edge of a move-locked window
- where: src/layout/desktop/dispatch.ts:106 (resizeWindow)
- scenario: In a 400px desktop with clamp: 'all', place a 100px-wide window at stored x: 400 and set lock.move. It shows at x: 300. Drag its east edge left by 20px. The width becomes 80px, but the unchanged stored x reclamps to 320px, so the left edge moves and the east edge stays at 400px. The gesture should preserve the visible left edge or disallow the resize if it cannot do so.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: resize bounds omit the position shift from reclamping the stored anchor
- confidence: sure

## Dragging one cascaded window moves other move-locked windows
- where: src/layout/desktop/dispatch.ts:227 (dispatchDesktop)
- scenario: Start with two windows lacking x/y, so the second shows at (24,24). Give the second lock.move and drag the first. The first gains explicit coordinates and drops out of the cascade, which moves the locked second to (0,0). The same shift follows a resize that makes the first window's position explicit.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: design
- cause: gesture commits change cascade membership without preserving locked peers
- confidence: sure

## Title controls cover dedicated resize handles
- where: src/layout/desktop/layout.ts:166 (composeDesktop)
- scenario: Give a 100×80 window resizable: ['e'] and a close control on the default end side. The 22px close control reaches the last pixel of the title band and covers its portion of the east resize edge. The control and handle have the same depth and the later button intercepts presses. A short title-only window also loses part of its south resize handle because the packing inputs omit the south edge and lower corners.
- evidence: read
- severity: low
- fix: src/layout/desktop-controls.ts
- size: function
- cause: title packing misses active resize geometry in the band
- confidence: sure

## Desktop controls recompute icon admission without the hidden slots used by layout
- where: src/layout/desktop/strategy.ts:123 (desktopStrategy.dispatchAffordance)
- scenario: Wrap an icon strategy that reserves a slot for a hidden icon using the documented hidden input. With the only slot reserved and minimize: 'icon', a minimized window appears as a shade with a Zoom control. Clicking Zoom reruns the icon strategy without the hidden slot, so the window now fits the icon layer in the recomputation. The control cannot find the shade's displayed rect and does nothing.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts, src/layout-types.ts
- size: design
- cause: dispatch recomputation omits a layout input
- confidence: sure

## Minimized icon projection drops the supported placement alias
- where: src/layout/desktop/place.ts:67 (layers)
- scenario: Wrap an existing icon strategy that groups items by a custom placement flag using LayoutItem.meta, which is still the documented placement alias. With minimize: 'icon', an explicit icon reaches it with the flag in meta, but a minimized window with the same flag arrives without meta and is grouped differently. Both should expose the same projected flags through the compatibility alias.
- evidence: read
- severity: low
- fix:
- size: line
- cause: projected placement has no legacy alias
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

<!-- done: 8 findings, files read: 8 -->
