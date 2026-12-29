## A branching listener loop exhausts memory before the response guard fires
- where: src/store/transaction.ts:296 (deliver)
- scenario: Two node.metaChanged listeners each increment a different metadata counter on the event's node on every notification. One initial setMeta produces two new events per delivered event. The breadth-first queue grows exponentially and retains deliveries it has already run, while the limit only checks each event's ancestry depth. The store hangs or exhausts memory long before it can report event-loop.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: depth-only limit on a branching delivery queue
- confidence: sure

## Stopping a listener loop can strand an announced throttle episode
- where: src/store/transaction.ts:320 (abandon)
- scenario: On a throttled store, a pending tracker observes throttle.pending for a pane. A metadata listener then answers its own event by incrementing a counter, and at response depth 1,000 it calls flushNow. The flush publishes the pane and removes its pending entry immediately, but its throttle.published delivery is queued at depth 1,001 and discarded by abandon. The tracker never gets the matching edge, despite the documented one-to-one pairing.
- evidence: read
- severity: low
- fix:
- size: design
- cause: loop cleanup drops episode edges after publication finalized
- confidence: sure

## A policy can install a persistent store subscriber
- where: src/store/store.ts:592 (subscribe)
- scenario: A collapsePolicy that registers a subscriber on its captured store while evaluating an empty tray can return its chosen collapse answer normally. subscribe adds a fresh wrapper on each policy evaluation and never calls the policy mutation guard. Repeated layout evaluations accumulate subscribers and later publications call them, whereas the policy contract requires the store to refuse the mutation and use the built-in answer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subscriber registration bypasses the policy guard
- confidence: sure

## A trial callback can commit changes after its rollback
- where: src/store/trial.ts:103 (runTrial)
- scenario: An internal caller passes an async callback that awaits a measurement and then calls store.moveNode. The callback type accepts it. runTrial reports ok with a Promise and takes back only the writes made before the first await. The move then resumes outside the trial, changes the live tree, and emits events. The callback contract should reject async functions at the call site, as Store.transact does.
- evidence: read
- severity: low
- fix:
- size: design
- cause: trial callback type accepts asynchronous work
- confidence: sure

## Files read

src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts
src/store/trial.ts

<!-- done: 4 findings, files read: 4 -->
