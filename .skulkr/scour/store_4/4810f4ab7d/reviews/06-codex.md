## A stack can lose its initial registration window to another container's microtask
- where: src/store/write.ts:295 (clearPopulating)
- scenario: Register container A, queue a microtask that registers the second tab of stack B, then synchronously register B with `show: 'dropped'` and its first visible tab. A's already-queued clear erases B's window before the second tab registers and makes that tab active. The second tab was queued before B was registered, so it belongs to B's initial build. The same early clear can come from a container registration that rolled back.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: design
- cause: shared clear microtask has no registration identity
- confidence: sure

## A rolled-back reentrant tick skips the rest of the committed frame
- where: src/store/turn.ts:51 (tick)
- scenario: After `tick(0)` establishes the clocks for two 100 ms turns, let A's `turn.frame` listener run `store.transact(() => { store.tick(75); throw new Error('cancel'); })` and catch it. During `tick(50)`, the nested rollback restores the angles and baselines but leaves the generation increment. The outer tick then skips B, leaving B at its initial angle instead of its 50 ms sample.
- evidence: read
- severity: medium
- fix: src/store/write.ts, src/store/core.ts
- size: function
- cause: reentrant generation is written outside the journal
- confidence: sure

## The event loop cutoff can deliver a transaction end without its begin
- where: src/store/transaction.ts:281 (abandon)
- scenario: A `transaction.end` listener starts another transaction every time it runs. Eventually the next `transaction.begin` exceeds the response limit and is discarded. Since commit already set `session.pair`, the cutoff still emits an end for that undelivered begin. A history listener receives an extra end and can close a bracket it never opened.
- evidence: read
- severity: low
- fix: src/store/transaction.ts
- size: function
- cause: queued and delivered begins share the same pair state
- confidence: sure

## Deferred publication subscribers inherit the writer's suspended locks
- where: src/store/transaction.ts:247 (holdDelivery)
- scenario: Lock pane B against hiding, then run a transaction inside `withLocksSuspended` that changes pane A and requests `flushNow`. A store subscriber responding to that flush can successfully hide B without `force`, because the suspended lock count is restored before the subscriber runs. An event listener responding to the same commit runs with lock guards in force.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: function
- cause: lock suspension is restored before deferred subscriber delivery
- confidence: sure

## Files read

src/store/transaction.ts
src/store/turn.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 4 findings, files read: 4 -->
