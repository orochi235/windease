## A nested store's delivery error makes a rolled-back outer operation look committed
- where: src/errors.ts:78 (changeStands)
- scenario: An undo restore runs in store A's transaction, changes A, then updates a separate store B whose listeners loop. B's event-loop error escapes the callback and causes A to roll back. HistoryController sees the same event-loop error and keeps its moved cursor even though A is still at the original snapshot. The cursor should follow whether the restore in A committed.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts, src/history.ts, src/gesture.ts
- size: design
- cause: commit status inferred from a propagated error code
- confidence: sure

## A focus subscriber sees the old pane blur before the new pane's earlier focus transition
- where: src/fsm.ts:176 (Machine.advance)
- scenario: Focus pane A, subscribe to both panes' focus machines with a shared recording callback, then call B's public focus.send('focus'). B transitions first and its store observer queues B's node.transitioned event, then adoptFocus sends blur to A. Machine.advance queues A's subscriber delivery before B's because it defers delivery after the observer returns. Machine subscriptions see A blur then B focus, while the store event stream correctly reports B focus then A blur. Committed transition notifications should follow the order of the changes.
- evidence: read
- severity: medium
- size: function
- cause: subscriber delivery queued after nested observers
- confidence: sure

## A frozen published machine can be installed as truth after its original node is removed
- where: src/fsm.ts:315 (MachineView ownership)
- scenario: Keep the Node returned for a visible root by a throttled store, unregister the root, then pass the retained Node to registerNode. The frozen lifecycle still says visible, so registration's destroyed-state check passes. MachineView delegates ownership to the now-unowned, destroyed live machine. The registered root permanently reads visible through its frozen state while can('hide') and send('hide') both refuse against the destroyed machine. Registering the stale view should be refused.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: frozen read views satisfy the writable registration type
- confidence: sure

## A canceled pointer session can hand its replacement press's release to the old gesture
- where: src/gesture-dom.ts:334 (startPointerSession.end)
- scenario: A mouse release is missed, then the next mouse press uses the same pointer ID. The session cancels with 'new pointer press'. A host using the documented option to call end(afterRelease) from cancel, for example to suppress the canceled drag's click, installs a late wait after the new press has already triggered onPress. The subsequent pointerup belongs to the replacement press, but the old handler consumes it and can suppress a legitimate click. The replacement press itself shows that the old release will never arrive.
- evidence: read
- severity: medium
- size: function
- cause: terminal cancellation still allows a late release wait
- confidence: sure

## A secondary-button press is accepted as a session but cannot complete
- where: src/gesture-dom.ts:266 (startPointerSession.onMove)
- scenario: An adapter creates a session from a real middle-button PointerEvent to implement a middle-button drag, which the public PointerPress type and documentation allow. The first move carries buttons=4, so the session cancels with 'primary button lost'. Even a stationary middle click only reaches the onUp cancellation path. The adapter needs either a session that tracks its initiating button or an API contract that refuses secondary-button sessions at setup.
- evidence: read
- severity: low
- size: design
- cause: public press descriptor omits the initiating button
- confidence: sure

## A gesture reports a commit before the enclosing store transaction can roll back
- where: src/gesture.ts:247 (Gesture.release)
- scenario: A host calls release inside store.transact, with GestureOptions.undo also backed by store.transact. The armed action writes placement, release returns true and onEnd('commit') runs, then a later synchronous operation in the outer transaction throws. The placement rolls back even though the screen reader or other host code already observed a successful gesture. The nested transaction wrapper has no way to tell release whether the outer transaction actually committed.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts
- size: design
- cause: nested transaction return treated as durable commit
- confidence: sure

## A synchronous arm notification failure interrupts an already-published offer
- where: src/gesture.ts:158 (Gesture.announceArm)
- scenario: A host supplies an accessibility announcer through onArm and its synchronous call fails, for example because the live region was just detached and its adapter throws. offer has already stored and published the target and set reportedArm, but it now throws to the pointer handler. Reoffering the same target does not retry or report the failure. The same announcer declared async only logs its rejection and allows offer to finish, even though the gesture state and notification failure are the same.
- evidence: read
- severity: low
- size: function
- cause: rejection handler does not cover synchronous throws
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
<!-- done: 7 findings, files read: 5 -->
