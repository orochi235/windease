## Unseeded registry entries can require state in four unchecked hooks
- where: src/layout-types.ts:195 (UnseededHooks)
- scenario: Register a plain strategy whose layout ignores state and whose `dispatchAffordance` takes `{ state: { step: number } }` and reads `state.step`. The method remains bivariant through `LayoutStrategy<unknown>`, and the unseeded branch never checks its parameters, so registration accepts it. On the first gesture the host passes undefined and the hook throws. The same gap admits a required state in `navigate`, `cellAt`, and the optional context to `canAccept`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: incomplete list of state-consuming hooks
- confidence: sure

## A resize lock added after planning makes a keyboard dock throw
- where: src/move.ts:313 (applyMove)
- scenario: Tear a tab out to a floating ancestor with an explicit tear size, so its preferred size is temporarily replaced. Resolve a keyboard move back onto the visible tab of its tear-enabled stack. Before applying the saved plan, set `lock.resize` on the floating pane. The plan clears the move-lock checks, then `dockNode` throws `LockedError` when it tries to restore the old preferred size. The stale command should leave the pane in place quietly, like a transfer whose destination acquired `lock.accept`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit lets a docking lock refusal escape
- confidence: sure

## A keyboard transfer can leave its focused pane on a page that is not shown
- where: src/move.ts:145 (tryMove), src/move.ts:319 (applyMove)
- scenario: Put one pinned pane on the first page of a flowed pager whose inner grid fits one item per page. With a focused pane in a container to its left, press Shift+Right toward that pinned pane. The trial inserts at slot zero, the pin keeps slot zero, and the moving pane settles at slot one on the second page. Flowed admission accepts the order and landing does not switch pages. The keyboard move commits with model focus on the pane that disappeared from view. It should leave the moved pane visible with focus or refuse the move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: admission checks the settled order without checking whether it still draws the focused branch
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts

<!-- done: 3 findings, files read: 6 -->
