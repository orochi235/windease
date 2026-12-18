## Mutable metadata and activity getters let callers change truth through a rollback
- where: src/store/store.ts:383 (getMeta), src/store/store.ts:397 (getActivity)
- scenario: With a node whose title is already set, assign `store.getMeta(id).title = 'Renamed'` in a transaction that later throws. The assignment typechecks and changes the stored record, so the rename survives rollback and no metadata event is queued. Updating an existing activity record through `getActivity` has the same failure. These reads should expose immutable records or detached copies.
- evidence: read
- severity: medium
- fix: src/store/view.ts, src/node.ts
- size: design
- cause: writable aliases of stored records
- confidence: sure

## A turn frame listener can observe a half-updated tick
- where: src/store/store.ts:365 (tick)
- scenario: Start two 100 ms turns at 0°, call `tick(0)`, and have a turn.frame listener read both truth hints on `tick(50)`. The first callback sees one hint at the halfway angle and the other at its initial angle. It can retarget the second turn before that turn receives the sample. Both updates from the public tick should commit before a listener can react.
- evidence: read
- severity: medium
- fix: src/store/turn.ts
- size: function
- cause: event delivery within the per-turn sampling loop
- confidence: sure

## A direct flush exposes suspended locks to store subscribers
- where: src/store/transaction.ts:402 (flushNow)
- scenario: On an unthrottled store, lock an existing pane against hiding and subscribe with a callback that calls `hideNode` on that pane. Invoke `store.withLocksSuspended(() => store.flushNow())`. The synchronous subscriber inherits the suspension and hides the pane. A flush deferred inside `transact` goes through `holdDelivery` and refuses the same hide, which is the expected subscriber behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: immediate flush bypasses the delivery scope that restores locks
- confidence: sure

## Nested rehome drops panes whose destination is rescued by another nested binding
- where: src/store/reads.ts:48 (rehomeKeepsTarget)
- scenario: An outer Zone with no rehome contains declarative sibling Zones A and B. A's rehome target is an imperatively registered tray under B. B's rehome target is an external archive. Register an imperative pane under A and unmount the outer Zone. B relocates the tray to the archive, but A's rehome was filtered out because the tray initially lay inside the outer Zone and the outer Zone had no rehome. The pane is destroyed even though its declared destination survives.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/store/lifecycle.ts
- size: design
- cause: destination survival only considers the outer rehome
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts

<!-- done: 4 findings, files read: 5 -->
