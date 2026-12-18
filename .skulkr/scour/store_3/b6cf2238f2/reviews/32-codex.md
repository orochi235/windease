## Disabling pinning repeatedly scans the same child order
- where: src/store/pins.ts:81 (clearChildPins)
- scenario: Turn pinning off on a large tool strip or board whose children are mostly pinned. Every pin requires an index for its event, so the loop searches the same sibling array from the start for each pinned child even though it is already traversing that array in order. The operation takes quadratic work in an all-pinned container and blocks the synchronous update. The loop's index already gives the slot.
- evidence: read
- severity: low
- size: function
- cause: repeated slot lookup during indexed traversal
- confidence: sure

## A nested rehome can send panes into a branch the outer removal will destroy
- where: src/store/reads.ts:48 (rehomeKeepsTarget)
- scenario: An outer group has a tear-down rehome target outside itself. Its nested binding wants to rehome an imperative pane into a live container under a different, retained direct child of the outer group. That direct child has already received a raw lifecycle `destroy` and still has its descendants in the store. The helper approves the destination because the branch is absent from the explicit removal set. The inner transfer succeeds, but the outer rehome excludes destroyed direct children from its move list and cascades through that branch. The helper should reject the destination because its branch will be cascaded. Raw destroy leaving a registered branch is exercised in src/store.lifecycle-departures.test.ts.
- evidence: read
- severity: medium
- size: line
- cause: survivorship check omits the lifecycle filter used by the move list
- confidence: sure

## Direct flush subscribers inherit the caller's suspended locks
- where: src/store/transaction.ts:309 (notifyAfterDelivery)
- scenario: Subscribe with a callback that calls `hideNode(B)`, where B has `lock.hide`. On an unthrottled store call `store.withLocksSuspended(() => store.flushNow())` outside a transaction. The publisher runs the subscriber synchronously through the no-session branch, so hiding B succeeds. The same subscriber is refused when the flush was deferred by wrapping it in `transact`, since `holdDelivery` clears the suspension before notifying. Notification callbacks should run with locks in force in both paths.
- evidence: read
- severity: medium
- size: function
- cause: immediate notifications bypass the delivery lock scope
- confidence: sure

## The raise API describes an order change for a rank-only flow operation
- where: src/store/store.ts:541 (Store.raise)
- scenario: Call `store.raise(id)` on a pinned child in a flow parent with another visible pane above it. The method's documentation describes moving the child last and keeping the pinned child's slot. The flow branch in src/store/focus/focus.ts actually raises the child's placement rank and leaves the entire order untouched. A consumer relying on the reference to choose how to observe the operation will watch the wrong field and miss the raise. The method documentation should describe the rank path and the effect of pins there.
- evidence: read
- severity: low
- size: line
- cause: method documentation predates rank-based raising
- confidence: sure

## The drop trial benchmark leaves all source and destination containers unshown
- where: src/store/trial.bench.ts:31 (build)
- scenario: Run the benchmark to measure the pointer-frame cost of moving, stacking, or splitting visible panes in a populated zone. Only the leaf panels get shown. The zone and all the groups remain mounted but invisible, so the fixture cannot produce those drops through the rendered tree and the operations traverse unshown containers. For example, lifecycle removal of the source group skips the visible-child fallback path even though that group occupies a visible slot in the workload being modeled. Show the zone and the groups when building the benchmark fixture.
- evidence: read
- severity: low
- size: function
- cause: visibility setup stops at leaf records
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts

<!-- done: 5 findings, files read: 5 -->
