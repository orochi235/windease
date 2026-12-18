## Strict cell drops reject ordinary windows on a desktop with grid icons
- where: src/layout/desktop/strategy.ts:188 (desktopStrategy.cellAt)
- scenario: Use desktopStrategy(gridStrategy) with drop: { cell: true, fit: 'refuse' }. Drag a regular window into the desktop. canAccept passes it independently of the icon grid, but cellAt returns undefined. The preset and Container drop handlers treat that as a rejected cell drop. Returning null would let the ordinary window use insertion without requiring an icon cell.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/desktop.phase2.test.ts
- size: line
- cause: non-grid windows are reported as invalid cell drops
- confidence: sure

## A shaded window can change cascade slots and move a locked sibling
- where: src/layout/desktop/dispatch.ts:220 (dispatchDesktop)
- scenario: In a 400×300 desktop with wrap enabled and a 24px cascade step, put a normal window first, a 290px-tall implicit window second, and a move-locked 80px-tall implicit window third. The second wraps to (0,0) and the third shows at (24,24). Shade the second to 28px. Instead of rolling up in place, it shows at (24,24), and the locked sibling jumps to (48,48). The shade path skips cascade holds, and the icon path excludes the toggled window even if it stays in the shade fallback.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: minimize proposals do not preserve displayed shade positions
- confidence: sure

## A shaded window loses floating dock behavior when there is no icon layer
- where: src/layout/desktop/strategy.ts:156 (desktopStrategy.float.floats)
- scenario: Tear a tab out into desktopStrategy() with minimize: 'icon', then minimize it and drop the shaded window back into a tear-enabled stack using a DragHandle. The desktop shows it as a floating shade because it has no inner strategy, but floats returns false. sourceFloatStrategy therefore skips dockNode and the ordinary move carries the desktop x/y and the tear's size record into the stack.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/desktop/place.ts
- size: function
- cause: floating classification ignores whether the icon layer exists
- confidence: sure

## A direct layout preview drops an incoming icon supplied through insertItem
- where: src/layout/desktop/layout.ts:69 (desktopGeometry)
- scenario: Call desktopStrategy(gridStrategy).layout with the existing icons in items and a preview carrying a new icon in insertItem, its insertId, and a valid cell. Grid's direct layout entry point can insert that missing arrival from the preview. Desktop finds no matching ID in its derived icons and sends no preview to grid, so the incoming icon never appears.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: preview routing requires the arrival to be present in items
- confidence: sure

## The documented desktop resize and overflow options are ignored
- where: src/layout/desktop/strategy.ts:91 (desktopStrategy)
- scenario: A container following the desktop option list in docs/concepts.md sets resize: true and overflow: 'clip'. A large window has no resize handles and still causes overflow to be reported. The keys read by the strategy are resizable and overflowMode.
- evidence: read
- severity: low
- fix: docs/concepts.md
- size: line
- cause: stale option names in the desktop documentation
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

<!-- done: 5 findings, files read: 9 -->
