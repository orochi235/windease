## Shading a window can move a move-locked cascade sibling
- where: src/layout/desktop/dispatch.ts:221 (dispatchDesktop)
- scenario: Use `wrap: true`, `minimize: 'shade'`, a 100px-high desktop, and three implicit windows. Give the second window an 85px height and the third a 30px height, with the default 24px cascade and sufficiently wide viewport. The second wraps to y=0, so the move-locked third starts at y=24. Shade the second to 28px and it now fits at y=24, moving the third to y=48. The third should stay at y=24, as it does when the minimize path computes cascade holds in icon mode.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: cascade holds gated on icon mode
- confidence: sure

## An icon drop can promise displacement that the desktop never renders
- where: src/layout/desktop/layout.ts:65 (desktopGeometry)
- scenario: Use `desktopStrategy(gridStrategy)` with `inner: { cols: 1, maxRows: 2, compact: 'up' }` and top-level `drop: { cell: 'displace' }`. Put two explicit icons in child order A then B, assigned to rows zero and one. Drop B onto A. Cell hit-testing forwards the top-level drop config and returns A's cell with a priority for B. The desktop's layout forwards only the nested bag, so the grid ignores priority and leaves A above B after the drop. B should take the cell it was dropped on and push A down.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts
- size: function
- cause: nested layout drops the container's cell policy
- confidence: sure

## Without an icon layer a shaded window cannot dock as a floating window
- where: src/layout/desktop/strategy.ts:156 (desktopStrategy)
- scenario: Configure `desktopStrategy()` with `minimize: 'icon'` and minimize a regular window. Layout renders it as a shaded window and still permits title dragging. The float classification calls it an icon, so DragEngine does not recognize it as a floating source when dropped onto a tear-enabled stack, and the desktop host skips its implicit cascade position when protecting locked windows.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: function
- cause: icon classification ignores whether an inner strategy exists
- confidence: sure

## Removing a regular window notifies the icon strategy of a departure it never owned
- where: src/layout/desktop/strategy.ts:108 (desktopStrategy)
- scenario: Wrap a custom icon strategy that stores its resident count in strategy state, seeds it from its initial items, adds the number of IDs in `land`, and subtracts one in `depart`. Use shade mode with two marked icons and a regular window. Moving the regular window out forwards a departure to the icon strategy, although initial state, layout, and arrivals exclude that window. The count drops to one while both icons are still present.
- evidence: read
- severity: low
- fix: src/layout/forward.ts, src/container-host/strategy-calls.ts
- size: design
- cause: departures bypass icon-layer membership filtering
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
