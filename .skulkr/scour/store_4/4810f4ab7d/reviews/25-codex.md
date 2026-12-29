## Separate listener transactions can share a history pair before either begin event is delivered
- where: src/store/transaction.ts:206 (commit)
- scenario: Two listeners for the same standalone node.metaChanged event each call store.transact with a different label, one updating each of two other panes. Both callbacks return with their changes committed before the delivery queue reaches the first transaction.begin. The first commit reserves session.pair and the second suppresses its own begin and end, so a history integration receives one labelled step for both changes. These calls are separate transactions and neither responds within an already delivered begin/end pair.
- evidence: read
- severity: medium
- size: design
- cause: a reserved pair is treated as an open pair for unrelated listener commits
- confidence: sure

## Subscriber feedback can starve the event loop across publication microtasks
- where: src/store/transaction.ts:341 (notifyAfterDelivery)
- scenario: On the default store, two publication subscribers mirror a pane's metadata in conflicting ways, one changing a published value of 1 to 2 and the other changing 2 to 1. Neither calls flushNow. Each write arms another publication microtask. The notification response count is deleted when the outer notification returns, so each microtask starts a new count and the loop never reaches event-loop. The browser cannot reach its next task or paint, whereas synchronous publication feedback from the same subscribers is stopped.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/throttle/publisher/flush.ts
- size: design
- cause: notification ancestry is discarded before scheduled publication
- confidence: sure

## A branching listener loop can exhaust memory before the response limit trips
- where: src/store/transaction.ts:296 (deliver)
- scenario: A node.metaChanged listener mirrors each new revision from pane A to panes B and C, incrementing each recipient's own counter. Listeners for B and C each update A's counter. Every two rounds double the queued responses. The limit checks each event's depth, so millions of deliveries and retained queue entries accumulate at depths far below 1,000. A single edit can freeze or exhaust the process before event-loop is raised.
- evidence: read
- severity: medium
- size: design
- cause: response limit counts depth without bounding the fan-out from one change
- confidence: sure

## Subscription changes survive a transaction rollback
- where: src/store/store.ts:592 (Store.subscribe)
- scenario: A composite host setup subscribes a pane to publication inside store.transact and then hits a duplicate ID while registering the pane. The registration is rolled back, but a later flush still invokes the failed setup's subscriber. The inverse also occurs when a teardown calls an existing unsubscribe before a later operation throws. The pane comes back on rollback and its subscriber stays detached. Both changes to the store's subscriber set bypass the journal.
- evidence: read
- severity: medium
- fix: src/store/write.ts
- size: function
- cause: subscriber set is mutated outside the write journal
- confidence: sure

## A due publication can replace the error that caused a rollback
- where: src/store/transaction.ts:110 (mutate)
- scenario: With the repository's FakeClock and notifyMs, stage a publication before entering store.transact, advance the clock to its deadline inside the callback, then throw a validation error. The catch rolls back and runs the deferred publication. If publication hits the synchronous subscriber feedback limit, it throws event-loop before mutate can rethrow the validation error. The caller loses the original error even though it caused the rollback.
- evidence: read
- severity: low
- size: function
- cause: rollback runs a fallible publication before propagating the original exception
- confidence: sure

## Files read

src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts
src/store/trial.ts

<!-- done: 5 findings, files read: 4 -->
