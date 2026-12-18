## A direct flush lets subscribers inherit suspended locks

- where: src/store/transaction.ts:405 (flushNow)
- scenario: Subscribe to a default Store, then call store.withLocksSuspended(() => store.flushNow()) with a visible pane locked against hiding. The synchronous subscriber can hide the pane without force, because passthrough publication calls notifyAfterDelivery without a delivery session. A flush deferred through transact restores locks for the same subscriber, as covered by transaction.test.ts.
- evidence: read
- severity: medium
- size: function
- cause: standalone flush bypasses delivery's lock isolation
- confidence: sure

## Store metadata and activity getters expose writable live records

- where: src/store/store.ts:383 (getMeta), src/store/store.ts:397 (getActivity)
- scenario: Register a pane with metadata title "Draft", then assign store.getMeta(id).title = "Final" inside a transact callback that throws. The assignment typechecks and edits the very bag View.getMeta reads from the node. The failed transaction leaves the new title in truth without replacing the record or emitting a change. getActivity exposes the same write path for activity. Both getters should prevent writes through the returned bag.
- evidence: read
- severity: medium
- fix: src/store/view.ts, src/node.ts
- size: design
- cause: writable aliases to record fields
- confidence: sure

## A turn-frame listener sees only part of a tick applied

- where: src/store/store.ts:365 (tick)
- scenario: Start 100 ms turns on two panes, tick at 0, and then tick at 50. A turn.frame listener reading both panes during the first notification sees the first pane halfway through its turn and the second at its starting angle. The public tick advances all pending turns from one clock sample, so their frame writes should commit before observers hear any of them.
- evidence: read
- severity: medium
- fix: src/store/turn.ts
- size: design
- cause: store tick delivers each pane's frame before advancing the next
- confidence: sure

## Nested rehome can deposit panes in a binding that is also unmounting

- where: src/store/reads.ts:58 (rehomeKeepsTarget)
- scenario: Outer rehomes to Archive and contains a store-created Tray plus JSX zones Source and Destination. Source rehomes to Destination. Destination is rendered under Outer in JSX with an explicit parentId of Tray, and Source contains an imperative pane. When Outer unmounts first, Tray passes the branch-survival test and moves to Archive with Destination. Source's pane is transferred to Destination, then Destination's own JSX teardown cascades it. Since Destination is itself going away, Source's rehome should be treated as unavailable even though Tray survives.
- evidence: read
- severity: low
- fix: src/react/useNodeBinding.ts, src/store/lifecycle.ts
- size: design
- cause: branch survival substituted for destination survival
- confidence: likely

## Stopping a listener loop can strand a published node in pending indicators

- where: src/store/transaction.ts:290 (abandon)
- scenario: Leave pane C pending in a throttled store, then start a node.metaChanged listener that increments a counter on pane A on every response. On the last permitted response, have the listener both write the next counter value and call flushNow inside a transact. The publisher installs C and removes its pending entry during commit. The response limit then discards the queued throttle.published for C, so a consumer that saw throttle.pending and clears its indicator on the documented matching event keeps showing C as pending.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: loop cutoff drops publication acknowledgments for completed episodes
- confidence: sure

## A transaction-end listener can merge its change into the preceding history step

- where: src/store/transaction.ts:286 (closePair)
- scenario: Register a transaction.end listener that once runs a new transaction changing pane B, then register the history integration that reads serialize(store) on transaction.end, as in src/history.test.ts. Run an initial transaction changing pane A. The earlier end listener commits B immediately, before history closes A's step. History captures both changes in A's step, then finds no difference at B's own end. One undo takes back both independently bracketed operations.
- evidence: read
- severity: medium
- size: design
- cause: later pair writes become visible before earlier pair finishes delivering its end
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts

<!-- done: 6 findings, files read: 5 -->
