## Transactions started by separate listeners can share a pair before either one begins
- where: src/store/transaction.ts:206 (commit)
- scenario: Two listeners for an unbracketed node.metaChanged each run a labelled transact, one to update a title and one to update a related node. The first listener reserves a pair whose begin is still queued. The second listener commits before that begin can run, sees the reservation, and loses its own begin, end, and label. The two changes become one history step even though neither listener responded inside an open pair. This differs from a turn committed while the first turn's begin has already been delivered.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: design
- cause: a reserved pair is treated as an open pair
- confidence: sure

## The event-loop cutoff can leave a published event without its pending event
- where: src/store/transaction.ts:320 (abandon)
- scenario: On a throttled store, a node.metaChanged listener that feeds back into itself also changes a previously clean pane on its last delivered response. That pane's change commits and the publisher marks its pending edge announced when it queues the event. The cutoff discards the event before delivery. After the loop is caught and disconnected, flushNow emits throttle.published for the pane without the matching throttle.pending, because the publisher still thinks pending was delivered.
- evidence: read
- severity: low
- fix: src/store/transaction.ts, src/throttle/publisher/gate.ts
- size: design
- cause: abandoned deliveries retain publisher announcement flags
- confidence: sure

## A circular drag verdict can cache a successful check before the cycle's stale input is reached
- where: src/store/trial.ts:47 (trialInputCurrent)
- scenario: Two target containers have collapse policies that ask drag.accepts about each other while their landing layouts run. Both targets have kept verdicts. Target A's input checks first reach B's verdict and later check A's viewport. After A resizes, validating A walks through B back to A. AcceptVerdicts.current provisionally returns true at the back edge, so B is cached as current. The outer check of A then fails on its resized viewport. A second read of B in the same admission can still reuse the cached true for B and skip refreshing a verdict that depends on stale A.
- evidence: read
- severity: low
- fix: src/store/trial.ts, src/dnd/DragEngine/accept/verdicts.ts
- size: design
- cause: memoization treats a provisional cycle result as final
- confidence: likely

## Files read

src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts
src/store/trial.ts

<!-- done: 3 findings, files read: 4 -->
