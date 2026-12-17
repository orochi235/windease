## A rolled-back reentrant tick skips the rest of the original frame
- where: src/store/turn.ts:51 (tick)
- scenario: Start linear turns on A and B and establish both baselines at tick(0). On A's frame during tick(50), try tick(75) inside a transact that throws, and catch the error. Both tentative samples are undone, but the generation still advances, so the original tick stops before sampling B at 50. B should advance to its halfway angle when the original tick returns.
- evidence: read
- severity: medium
- fix: src/store/write.ts
- size: function
- cause: tick generation is updated outside the undo journal
- confidence: sure

## An aborted removal can restore a node with an untracked focused machine
- where: src/store/write.ts:251 (writeSubscription)
- scenario: With A blurred and B focused, keep A's focus machine, then unregister A inside transact, send focus to the retained machine, and throw. Unregister detached the machine owner, so the send bypasses the journal and can call subscribers synchronously. Rollback restores A's node and reattaches its machine, but A and B are now both focused while focusedId still names B. The abort should restore A blurred and deliver no intermediate subscription callback.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/transaction.ts
- size: design
- cause: removing a subscription releases machine ownership before commit
- confidence: sure

## Deferred flush subscribers inherit the caller's suspended locks
- where: src/store/transaction.ts:247 (holdDelivery)
- scenario: Subscribe a callback that attempts to hide a visible node with lock.hide. Inside withLocksSuspended, run a transaction that changes metadata and requests flushNow. Event callbacks run with guards enabled, but the deferred store subscriber runs after holdDelivery restores the suspension and can hide the locked node without force.
- evidence: read
- severity: medium
- size: function
- cause: lock suspension is restored before deferred subscriber notification
- confidence: sure

## Stopping a listener loop can deliver an unmatched transaction end
- where: src/store/transaction.ts:281 (abandon)
- scenario: Have a transaction.end listener open another empty transaction. Once the next transaction.begin exceeds the response limit, delivery abandons that undelivered begin but calls closePair because the pair was assigned when the begin was queued. A history observer gets an extra transaction.end for a transaction.begin it never received.
- evidence: read
- severity: low
- size: function
- cause: a queued begin and a delivered begin share the same pair state
- confidence: sure

## A rolled-back registration can close the next stack's initial build early
- where: src/store/write.ts:295 (clearPopulating)
- scenario: Register a stack inside a transaction that aborts. Next, queue a microtask to register a child under another stack, then synchronously register that second stack with show: 'dropped'. The abort left a clear microtask ahead of the queued child registration. It clears the second stack's build marker before the child arrives, so the child becomes selected even though its registration was queued before its stack's registration.
- evidence: read
- severity: low
- fix: src/store/container.ts
- size: function
- cause: a queued global clear survives rollback and clears windows belonging to later registrations
- confidence: sure

## Stacking onto a floating pane leaves the two panes in separate layout layers
- where: src/store/wrap.ts:160 (stackNodes)
- scenario: Attach a host for floatingStrategy(stackStrategy), with visible pane B marked floating and visible pane A tiled. Call stackNodes(A, B, { id: newGroup }). The existing-stack branch only reorders A in their current parent. B remains a floating pane and A remains a tab in the inner stack. The two panes should become tabs of one group in B's floating slot.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/dnd/DragEngine/tree.ts
- size: design
- cause: stack reuse checks the parent strategy but ignores whether the onto pane participates in its tab layout
- confidence: sure

## Files read

src/store/transaction.ts
src/store/turn.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 6 findings, files read: 4 -->
