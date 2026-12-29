## Stopping a listener loop can drop notification of an already published wave
- where: src/store/transaction.ts:284 (holdDelivery)
- scenario: On a throttled store, make a pending update and call flushNow(). A throttle.published listener starts two node.metaChanged listeners bouncing updates between two nodes. The forced drain installs its records and queues subscriber notification before event delivery. Abandoning delivery leaves the last event at response depth 1,000, then notifyAfterDelivery silently discards the queued notification when it charges response 1,001. flushNow() throws event-loop, but subscribers miss the wave already installed in the published view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: publication notification inherits the exhausted event response budget
- confidence: sure

## Sequential transactions from an unbracketed listener lose the second transaction label
- where: src/store/transaction.ts:206 (commit)
- scenario: A listener on node.metaChanged from a standalone setMeta calls transact twice in sequence, first with label 'layout' and then with label 'selection'. Each callback changes a different node and returns before the next call starts. The first call reserves the delivery session's pair, whose begin cannot run until the listener returns. The second call sees that reservation and drops its own pair, delivering only begin and end for 'layout'. Neither call runs inside the other's callback or responds to an event inside its delivered pair. A consumer using the pair to identify the committed selection operation never receives its label.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: transaction pair reservation is shared across sequential listener calls
- confidence: sure

## Files read

src/store/store.ts
src/store/transaction.ts
src/store/trial.bench.ts
src/store/trial.ts

<!-- done: 2 findings, files read: 4 -->
