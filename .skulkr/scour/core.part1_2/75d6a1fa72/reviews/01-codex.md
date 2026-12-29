## A standalone machine can hang while draining subscriber feedback
- where: src/fsm.ts:260 (Machine.deliver)
- scenario: A standalone editor machine accepts `open` and `close`. One subscriber closes an editor when it opens without a selection, and another reopens it whenever it closes while the host's open flag is still set. Each callback appends another transition to the same array the live iterator is draining. The original `send('open')` never returns and the array keeps growing. Delivery should terminate on the feedback loop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded iteration over the growing pending queue
- confidence: sure

## An event loop in a different store can make a rolled-back gesture report success
- where: src/errors.ts:78 (changeStands)
- scenario: A labeled gesture writes placement in store A, then synchronously updates a separate store B. B has a listener feedback loop and throws `event-loop` after committing its own change. The error escapes the gesture's undo callback and store A rolls back the placement. The gesture classifies the error as proof that its own change stands and calls `onEnd('commit')`. It should report cancellation for the rolled-back edit.
- evidence: read
- severity: medium
- fix: src/gesture.ts, src/store/transaction.ts
- size: design
- cause: code-only classification loses which operation committed
- confidence: sure

## A canceled pointer session can consume the replacement press's release
- where: src/gesture-dom.ts:334 (startPointerSession.end)
- scenario: A custom handle uses the documented `session.end(afterRelease)` inside its cancel callback to suppress the click after an interrupted drag. The mouse releases outside the window and its next press inside reuses the same pointer ID. The new press cancels the old session, but the cancel callback can install a new late-release wait. The old session hands the new press's pointerup to its click-suppression callback. It should stop waiting when the replacement press proves the old release was missed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: terminal cancellations allow a late-release wait to be installed
- confidence: sure

## A drag with only a mouse pointer type can drop on an unrelated touch release
- where: src/gesture-dom.ts:307 (startPointerSession)
- scenario: A host using the DOM DragController starts a mouse drag with `tryBegin(id, { pointerType: 'mouse' })`, which its public options permit. On a touchscreen laptop, the user lifts a finger while holding the mouse button. The session's release watcher matches every pointer ID and passes the touch coordinates to the controller's drop handler. The known mouse type should rule out touch releases even when the pointer ID is absent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release matching ignores the known pointer type
- confidence: sure

## A gesture can announce a commit while its enclosing store transaction is still open
- where: src/gesture.ts:246 (Gesture.release)
- scenario: A host calls `release()` inside `store.transact` to group a placement edit with another store change. The gesture's undo wrapper joins the open transaction. `release()` calls `onEnd('commit')` while the edit is still provisional, so the host can announce success or perform another action on that signal. If the enclosing callback then throws, the placement is rolled back but the gesture has already ended as a commit. The completion signal must account for the outer transaction's outcome.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: design
- cause: nested transaction return treated as final commit
- confidence: sure

## Taking store ownership during an entry callback reverses subscriber delivery
- where: src/fsm.ts:125 (Machine.send)
- scenario: A custom pane lifecycle is still standalone when it moves from mounted to visible. Its visible entry callback registers the pane and immediately calls `store.hideNode(id)` because its parent UI is collapsed. The hidden transition is now store-owned and its notification runs during the entry callback. Only afterward does the original standalone send drain the earlier visible transition. A subscriber sees hidden then visible while the machine ends hidden. Subscribers should receive the two transitions in acceptance order.
- evidence: read
- severity: low
- fix:
- size: design
- cause: ownership changes switch between independent delivery queues
- confidence: sure

## Files read
src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts

<!-- done: 6 findings, files read: 5 -->
