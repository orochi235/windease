## Metadata returned by the store can change without a journal entry
- where: src/store/store.ts:383 (getMeta)
- scenario: A host updates a panel title with `store.getMeta(id).title = 'Renamed'` inside `transact`, then a later operation in the callback throws. The assignment typechecks and changes the existing node's metadata in place, so rollback leaves the new title and subscribers never receive a replacement node or a metadata event. The metadata read should prevent direct writes to the stored bag so updates go through `setMeta`. `getActivity` at line 397 exposes the same problem.
- evidence: read
- severity: medium
- fix: src/store/view.ts
- size: design
- cause: mutable metadata and activity bags escape through public getters
- confidence: sure

## A direct flush gives subscriber mutations the caller's lock bypass
- where: src/store/transaction.ts:402 (flushNow)
- scenario: Subscribe to the store with a callback that attempts to hide a pane protected by `lock.hide`, then call `store.withLocksSuspended(() => store.flushNow())` on an unthrottled store. The direct publisher notification runs with the bypass still active, so the hide succeeds. The same callback is refused if the flush is requested inside `transact`, whose delivery session reinstates locks before notifying subscribers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direct publisher notification bypasses the delivery session's lock handling
- confidence: sure

## Nested rehome accepts a destination under a destroyed branch that will be cascaded
- where: src/store/reads.ts:58 (rehomeKeepsTarget)
- scenario: A mounted zone has a nested JSX group with a rehome destination below a different, store-owned direct child group. A listener sends `destroy` to that direct child group's lifecycle, leaving its records and descendants in the store as raw destruction does. When the outer zone unmounts with an external rehome target, the nested destination still has a live container and its direct branch is absent from the explicit deletion set, so this check accepts it. The enclosing unregister excludes the destroyed branch from the children it moves, then cascades through that branch and destroys the panes just moved there. The destination should fail the same survival check as a branch explicitly marked for deletion.
- evidence: read
- severity: low
- fix:
- size: line
- cause: survival check omits the branch's lifecycle filter
- confidence: sure

## The tab activation API accepts a lock option that it always overrides
- where: src/store/store.ts:413 (setActiveChild)
- scenario: A host forwards its usual `{ force: false }` option to activate a tab in an arrange-locked stack. The call typechecks, and the only option in `MutateOptions` is overwritten with `force: true` downstream. Tab activation is intentionally ungated, so its signature should reject a lock option that has no effect.
- evidence: read
- severity: low
- fix: src/store/container.ts
- size: design
- cause: shared lock options exposed on an unconditionally unlocked operation
- confidence: sure

## Benchmark output labels 51 and 501 records as 50 and 500 nodes
- where: src/store/trial.bench.ts:91 (a drop trial)
- scenario: Run either benchmark size. The builder creates 16 or 166 three-node groups plus the three fixed records, and the JSON records the actual count. The console line calls those runs 50 or 500 nodes without indicating those are nominal sizes, so a reader transcribing the measured tree size from the console gets the wrong count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: console label uses the requested size instead of the measured record count
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts

<!-- done: 5 findings, files read: 5 -->
