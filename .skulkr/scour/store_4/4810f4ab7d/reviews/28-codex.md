## A listener on another store inherits suspended locks on the first store
- where: src/store/transaction.ts:273 (holdDelivery)
- scenario: An app has two window stores with a listener that mirrors a change from B to A. In a synchronous withLocksSuspended callback on A, update B's metadata. B delivers the event and its listener calls A.hideNode on an A pane with lock.hide. Delivery clears B's lock suspension only, so A hides the locked pane. The listener should run with locks enforced, just as it would if the triggering event were emitted on A.
- evidence: read
- severity: low
- fix: src/store/store.ts, src/store/view.ts
- size: design
- cause: delivery masks lock suspension only on the emitting store
- confidence: sure

## The synchronous flush recursion guard can leave subscribers one publication behind
- where: src/store/transaction.ts:346 (notifyAfterDelivery)
- scenario: Register a view subscriber first and a work-queue subscriber second, then call flushNow. On each notification the queue subscriber applies one pending metadata update and calls flushNow until its 33 updates are exhausted. At the depth cap, a flush has already published its update and canceled the pending notification, but notifyAfterDelivery drops the entire subscriber sweep. The view subscriber last ran before that update and sees no further notification unless unrelated work changes the store. Stopping a recursive chain should still leave observers notified of the committed state.
- evidence: read
- severity: low
- size: function
- cause: recursion guard drops the only notification for an installed publication
- confidence: sure

## The event-loop guard can strand a published episode in listeners' pending state
- where: src/store/transaction.ts:325 (abandon)
- scenario: On a throttled store, track withheld panes by adding them on throttle.pending and removing them on throttle.published, as the paired-event contract permits. A looping node.metaChanged listener changes the same pane repeatedly and calls flushNow on the response that crosses the limit. Its first throttle.pending has already been delivered. The flush removes the episode from the publisher and queues throttle.published behind the over-limit metadata event. The guard discards both queued events. The pane has published and the next flush has no episode to announce, so the consumer keeps it marked pending. The loop guard should preserve or reconcile the closing edge for publications that already committed.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: queue abandonment drops closing edges for already-published episodes
- confidence: sure

## Files read

src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts
src/store/trial.ts

<!-- done: 3 findings, files read: 4 -->
