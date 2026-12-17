## A rolled-back listener tick skips the remaining turns in the original tick
- where: src/store/turn.ts:51 (tick)
- scenario: Start turns A and B, then anchor both at 0. On A's frame at 50, a listener opens a transaction, ticks at 60, and throws, catching the error outside that transaction. The nested tick's angle and timing changes roll back, but its generation increment survives. The original tick breaks before sampling B, so B stays at 0 until another tick instead of showing its frame at 50.
- evidence: read
- severity: medium
- fix: src/store/write.ts
- size: function
- cause: tick generation is written outside the undo journal
- confidence: sure

## Undoing a turn cancellation moves it behind other running turns
- where: src/store/write.ts:313 (writeEntry)
- scenario: Start and anchor turns A and B in that order with equal durations. In a transaction, cancel A with an explicit turn hint and then throw. Undo restores A with Map.set, which appends it behind B. The next tick commits B first, reversing the completion events and history steps relative to the same call sequence without the failed transaction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: map entry undo restores the value but drops its iteration position
- confidence: sure

## Deferred flush subscribers inherit the initiating callback's lock suspension
- where: src/store/transaction.ts:247 (holdDelivery)
- scenario: Subscribe with a callback that hides a pane protected by lock.hide. Call withLocksSuspended around a transaction that requests flushNow. Event listeners run with locks enforced, but holdDelivery restores the caller's suspension before invoking the deferred subscriber, so the subscriber's unforced hide succeeds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lock suspension is restored before deferred subscriber delivery
- confidence: sure

## A new stack's drop selection overwrites a strategy hook's explicit tab selection
- where: src/store/wrap.ts:219 (stackNodes)
- scenario: Stack visible A onto visible B with show: 'dropped', taking A from a container with a depart hook. When A leaves, that hook calls setActiveChild on the new stack to show B, which has already joined it. The wrap then unconditionally auto-selects A. The existing-stack move path preserves the same hook's explicit choice through captureArrivalSelection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the new-stack arrival lost its explicit-selection guard
- confidence: sure

## Wrap acceptance walks the pruning chain on every pointer move
- where: src/store/wrap.ts:517 (wrapKeepsTarget), src/store/wrap.ts:494 (stackKeepsDestination)
- scenario: Drag one pane out of a chain of nested single-child auto-pruning groups while hovering a wrap target. The pointermove intent check calls wrapKeepsTarget and walks each ancestor until the chain ends. The existing-stack check does the same up to a candidate stack. Acceptance work for one item grows with tree depth, even when the attempted source and target have not changed.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/intent.ts
- size: design
- cause: pointermove acceptance repeats structural departure analysis
- confidence: sure

## A turn frame's pending event can follow the pending event for a listener's later write
- where: src/store/transaction.ts:345 (reportWrite)
- scenario: On a throttled store with clean A and B, listen for A's turn.frame and update B's title in that listener. A's frame stages its pending episode first, but reportWrite drains the frame's entire delivery session before announcing the episode. Observers receive turn.frame for A, B's metadata and pending events, and only then throttle.pending for A. Commit delivery normally queues the initiating change's pending event before the listener's response.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the frame and its pending notification use separate delivery sessions
- confidence: sure

## Files read

src/store/transaction.ts
src/store/turn.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 6 findings, files read: 4 -->
