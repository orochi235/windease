## A rolled-back reentrant tick can skip the rest of a live frame
- where: src/store/turn.ts:51 (tick)
- scenario: Start two turns at tick 0. When the first completes at tick 100, its hint listener tries tick 150 inside a transaction that then throws, and catches the error. The journal takes back tick 150's angle and time writes, but its generation survives. Tick 100 stops before visiting the second turn, leaving it at its previous angle until a later frame.
- evidence: read
- severity: medium
- fix: src/store/write.ts
- size: function
- cause: tick generation bypasses the undo journal
- confidence: sure

## Rolling back a turn cancellation changes which turn finishes first
- where: src/store/write.ts:310 (writeEntry)
- scenario: Start turns A and B, then call setHints on A to cancel its turn inside a transaction that throws. Undo restores A by inserting it at the end of the turning map. When both finish on the same tick, B's completion listener now runs first and can see A still in flight, whereas without the failed operation A already completed.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: undo restores the map entry without restoring its iteration order
- confidence: sure

## The event loop cutoff can emit a transaction end without a begin
- where: src/store/transaction.ts:275 (abandon)
- scenario: Chain ordinary node.metaChanged listener responses with setMeta, then have the response at depth 1,000 use transact for its next edit. Its transaction.begin is queued at depth 1,001. The loop guard discards that begin, but abandon still delivers transaction.end for the pair, leaving consumers that bracket work with the events with an unmatched end.
- evidence: read
- severity: low
- fix:
- size: function
- cause: queued and delivered transaction begins share the same open-pair flag
- confidence: sure

## Stacking onto a floating pane joins the tiled stack instead
- where: src/store/wrap.ts:160 (stackNodes)
- scenario: Attach floatingStrategy(stackStrategy) to a parent with a tiled tab and a pane marked floating. Stack a pane from another container onto the floating pane. The store sees the inner stack and moves the source into the tiled tab list. The floating pane stays in its own window even though the call should wrap the two panes in that window's slot.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/dnd/DragEngine/tree.ts, src/dnd/structuralDrop.ts
- size: function
- cause: stack detection checks the parent strategy and ignores which children it includes
- confidence: sure

## Deferred flush subscribers inherit the caller's suspended locks
- where: src/store/transaction.ts:247 (holdDelivery)
- scenario: A history restore uses withLocksSuspended around a transaction and asks for flushNow before committing. A subscribed callback reacts by hiding a pane with lock.hide. Store event listeners run with locks enforced, but the deferred subscriber runs after the suspension is restored, so its hide succeeds even though the restore callback only authorized its own writes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscriber notification runs after restoring the caller's lock suspension
- confidence: sure

## Files read

src/store/transaction.ts
src/store/turn.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 5 findings, files read: 4 -->
