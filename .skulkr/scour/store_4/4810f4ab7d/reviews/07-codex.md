## A rolled-back nested tick skips the remaining turns in the outer tick
- where: src/store/turn.ts:51 (tick)
- scenario: Start linear turns on A and B and establish both baselines with tick(0). A's frame listener calls transact, ticks at 75, throws, and catches the transaction failure. When the outer tick(50) resumes, B still has its angle from time 0 because the rolled-back inner tick incremented the generation that stops the outer loop. B should receive its time-50 sample.
- evidence: read
- severity: medium
- fix: src/store/write.ts
- size: function
- cause: tick supersession survives rollback
- confidence: sure

## Deferred flush subscribers inherit the committing caller's lock bypass
- where: src/store/transaction.ts:245 (holdDelivery)
- scenario: A host calls withLocksSuspended around a transaction that updates a node and requests flushNow. A store subscriber responding to that publication calls hideNode on a different node with lock.hide. It succeeds because holdDelivery restores the caller's suspended locks before invoking the deferred subscriber. The subscriber should receive the same lock checks as an event listener responding to that commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lock restoration precedes subscriber delivery
- confidence: sure

## Rolling back a cancelled turn changes the next frame's delivery order
- where: src/store/write.ts:231 (writeTurn)
- scenario: Start turns on A and then B. A's frame listener retargets B. In a transaction, use setHints(A, { turn: 0 }) to cancel A, then throw and catch the rollback. Restoring the deleted turn via Map.set appends A after B. The next tick now advances and reports B's old turn before A can retarget it, whereas without the failed operation A's listener retargets B before B is sampled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: undo restores turn values but loses insertion order
- confidence: sure

## Stacking onto a floating pane mistakes it for a tab of the parent's inner stack
- where: src/store/wrap.ts:160 (stackNodes)
- scenario: Attach a host with floatingStrategy(stackStrategy), give it a floating target pane, and call stackNodes with an ordinary source from another parent. The existing-stack branch moves the source into the parent's tiled stack and leaves the target floating separately. The target belongs to the floating layer, so the call should create a stack in its floating slot containing both panes.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts, src/dnd/structuralDrop.ts
- size: function
- cause: existing-stack detection checks strategy identity without checking target inclusion
- confidence: sure

## Policies can request a publication reset despite the mutation guard
- where: src/store/transaction.ts:386 (resetPublished)
- scenario: With a throttled store holding a pending update, an easing callback calls store.resetPublished() before returning progress. The reset drains the update and can call observers during the policy, and askPolicy accepts the progress as though no mutation was attempted. A reset request from a policy should be refused just like flushNow and cause default easing to be used.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reset lacks the policy mutation guard
- confidence: sure

## Files read

src/store/transaction.ts
src/store/turn.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 5 findings, files read: 4 -->
