## A listener and a flush subscriber can recurse past the event-loop cutoff
- where: src/store/transaction.ts:260 (holdDelivery)
- scenario: On an unthrottled store, a node.metaChanged listener calls flushNow to synchronize the view. A store subscriber answers each notification by alternating a metadata flag. The deferred subscriber runs after c.delivery is cleared, so its write starts a fresh delivery session at response zero. Each flush runs after a new write has scheduled publication, so the publisher's already-notifying guard permits it. The cycle recurses until the JS stack fails instead of stopping with event-loop.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/throttle/publisher/flush.ts
- size: design
- cause: response ancestry discarded before synchronous subscriber delivery
- confidence: sure

## A clock callback can publish an open transaction's writes even if it rolls back
- where: src/store/store.ts:137 (Store constructor)
- scenario: Use the repository's FakeClock with a throttled store. Make a metadata update that leaves a pane pending with a scheduled notify timer. Open transact, change that pane's metadata again, advance the clock through the timer, then throw. The publisher reads the tentative truth record, installs it in published and drains the pending entry. The afterEvents callback also invokes store subscribers while the transaction is still open. Rollback restores truth and discards the queued publication edge, but published keeps the rolled-back metadata with no pending entry to repair it.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts, src/throttle/publisher/flush.ts
- size: design
- cause: scheduled publisher flush has no open-transaction gate
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts
src/store/store.ts
src/store/transaction.ts

<!-- done: 2 findings, files read: 5 -->
