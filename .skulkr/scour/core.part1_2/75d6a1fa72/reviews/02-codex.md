## Registering a machine inside a subscriber can reverse transition delivery
- where: src/fsm.ts:182 (Machine.announce)
- scenario: Subscribe two callbacks to a fresh node's lifecycle. In the first callback for `visible`, register the node and call `store.hideNode(id)`. The second callback hears `hidden` before `visible` because the committed hide announces immediately while the standalone show is still delivering its first subscriber. It should hear visible then hidden, as it would if the machine started out registered.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: separate delivery paths across ownership changes
- confidence: sure

## A standalone machine can hang when subscribers keep sending transitions
- where: src/fsm.ts:260 (Machine.deliver)
- scenario: A host creates a lifecycle machine before registration and subscribes two UI synchronization callbacks, one sending hide on visible and one sending show on hidden. Sending show starts appending to the same pending array that deliver is iterating. The call never returns and the array grows until memory is exhausted. A response limit should terminate the cycle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded synchronous response queue
- confidence: sure

## A listener loop in another store can mark a rolled-back gesture as committed
- where: src/errors.ts:78 (changeStands)
- scenario: A gesture uses store A's transact for undo. Its commit moves a pane in A and then synchronously edits store B, whose listeners hit the event-loop limit. A rolls back the move when B's error escapes. Gesture.release still calls onEnd('commit') because the error code establishes that B committed, but is also taken as proof that A committed.
- evidence: read
- severity: medium
- fix: src/gesture.ts, src/history.ts, src/store/transaction.ts
- size: design
- cause: commit status inferred from an error without transaction provenance
- confidence: sure

## A new press can be mistaken for the release of the press it replaced
- where: src/gesture-dom.ts:247 (startPointerSession cancel)
- scenario: A mouse release is missed and the next pointerdown reuses the mouse pointer ID. The session correctly cancels with 'new pointer press'. If its cancel handler uses the documented session.end(afterRelease) to consume a possible trailing click, the old session re-arms its release wait and calls afterRelease on the new press's pointerup. The cancellation already established that the old release is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: terminal cancellation leaves the late-release wait eligible
- confidence: sure

## Optional trace formatting can prevent a valid gesture target from arming
- where: src/gesture.ts:291 (Gesture.trace)
- scenario: A host implements a gesture that selects a saved preset's node map and offers the map produced by fromDockview, which uses a null prototype. With the default show function, String(target) throws because the map has no primitive conversion methods. Even with dnd tracing disabled, offer throws and never arms the target. The target should remain usable with the default diagnostic options.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eager trace formatting assumes every target can be stringified
- confidence: sure

## Interruptible commits can report cancellation after the store has already committed
- where: src/gesture.ts:260 (Gesture.cancel)
- scenario: A host enables interruptibleCommit so its synchronous admission check can cancel, then uses store.moveNode as the last step in commit. A node.moved listener closes the gesture's surface and calls cancel. The event runs after the move commits but before moveNode returns, so release reports false and onEnd receives 'cancel' despite the pane moving. The option describes cancellation before writes and provides no way for the host to seal admission before calling the store.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: interruptibility stays enabled through synchronous post-commit delivery
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts

<!-- done: 6 findings, files read: 5 -->

