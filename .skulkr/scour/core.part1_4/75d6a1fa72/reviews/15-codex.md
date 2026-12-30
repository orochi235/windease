## Applying a saved keyboard dock throws if the pane becomes resize-locked
- where: src/move.ts:312 (applyMove)
- scenario: Tear a tab into a floating container with a supplied size, resolve a keyboard move back to a stack with a visible tab, then set only `lock.resize` on the floating pane before applying the plan. The source, occupant, and move permissions still pass. The dock attempts to restore the pane's prior preferred size, so `assertDockUnlocked` throws through `applyDrop` to the host. Resolving the same move after the lock instead returns null. Applying a saved plan should also leave the pane in place without throwing for this refusal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit propagates a live docking refusal that resolution converts to a no-op
- confidence: sure

## A registered drop hook can require state that the drag engine omits
- where: src/layout-types.ts:846 (LayoutStrategyHooks.canAccept)
- scenario: Register a custom layout that needs no state to place panes but defines `canAccept(items: LayoutItem[], options: Record<string, unknown>, context: { state: { capacity: number } })` and reads `context.state.capacity`. The method signature accepts that narrower parameter through bivariance, and the unseeded registry check omits `canAccept`. A first drop on the fresh container passes `{ state: undefined, ... }`, so the hook throws. The type should require the hook to accept the context admission actually supplies, even for a strategy that seeds state for layout.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional state contract on a bivariant method
- confidence: likely

## One affordance can declare both a bounded extent and free keyboard travel
- where: src/layout-types.ts:379 (Affordance)
- scenario: A custom strategy adds horizontal extent bounds to its two-axis resize handle and keeps `travel: { x: true, y: true }` so both sets of arrow keys can still resize. The declaration typechecks, but the React handle clears `travel` whenever it sees bounds, so Up and Down stop resizing. A type that makes the two modes exclusive would catch the ignored declaration.
- evidence: read
- severity: low
- fix: src/layout/desktop/resize.ts
- size: design
- cause: mutually exclusive keyboard modes are independently optional
- confidence: sure

## Files read
src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts
src/move.ts

<!-- done: 3 findings, files read: 6 -->
