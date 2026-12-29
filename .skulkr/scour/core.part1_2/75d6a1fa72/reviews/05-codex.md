## An event-loop error from a second store can mark rolled-back work as committed
- where: src/errors.ts:78 (changeStands)
- scenario: A gesture's commit opens a transaction in store A, changes a pane, then updates store B to synchronize another workspace. B's listeners hit the event-loop limit and throw. A rolls back its pane change and propagates B's error, but the gesture reports a commit. The check needs to identify whether the gesture's own operation committed.
- evidence: read
- severity: medium
- fix: src/store/transaction.ts, src/gesture.ts, src/history.ts
- size: design
- cause: commit status inferred from an error code without operation provenance
- confidence: sure

## Machine subscribers hear a focus handoff in reverse transition order
- where: src/fsm.ts:171 (Machine.advance)
- scenario: Focus pane A, subscribe to both A's and B's focus machines, then focus B by sending 'focus' to B's registered machine. B moves to focused first. Its store observer then moves A to blurred. A queues its machine notification before B does, so subscribers hear A blur before B focuses even though the corresponding store transition events and the actual writes run in the opposite order. The transaction contract calls for delivery in change order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: delivery queued after observers can advance other machines
- confidence: sure

## A standalone machine can hang while draining reentrant subscriber transitions
- where: src/fsm.ts:262 (Machine.deliver)
- scenario: Use a standalone Machine for a pane, with one subscriber that sends 'show' when it becomes hidden to enforce required visibility and a second that sends 'hide' when it becomes visible while its parent is hidden. Starting either transition appends a new transition on each pass through the drain. send never returns and the array retains all processed transitions as it grows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded queue drain with reentrant producers
- confidence: sure

## Moving pointer capture from a closed shadow child to its host cancels the session
- where: src/gesture-dom.ts:283 (startPointerSession.onLostCapture)
- scenario: A host starts a drag from a grip in its closed shadow root and captures to the grip. It later calls capture(host) to move capture to a stable element. The old grip's lostpointercapture event is retargeted to the host at both the window and host listeners. Since the session already records the host as captured, it cancels even though the host is receiving capture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: retargeted loss of previous capture mistaken for loss of current capture
- confidence: sure

## A post-commit store listener can report an interruptible gesture as canceled
- where: src/gesture.ts:260 (Gesture.cancel)
- scenario: A host sets interruptibleCommit so admission may cancel a drag, and its commit calls store.moveNode directly. A node.moved listener closes the source editor and calls gesture.cancel. The store delivers the listener after moving the pane but before moveNode returns. The gesture still allows cancellation and reports cancel even though the pane moved. The option describes cancellation before the write.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: interruptibility spans both admission and synchronous post-commit delivery
- confidence: sure

## Default trace formatting can throw on an otherwise usable gesture target
- where: src/gesture.ts:301 (Gesture.show)
- scenario: A headless host offers a null-prototype record built as a lookup of pane IDs, using a Gesture<Record<string, boolean>> without a show callback. String(target) throws because the record has no primitive conversion. The trace message is evaluated even when tracing is disabled, so offer throws before arming the record.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional coercion of a generic payload for logging
- confidence: sure

## A stale published record can register a visible node whose live lifecycle is destroyed
- where: src/fsm.ts:311 (MachineView ownership methods)
- scenario: In a throttled store, retain a published record of a visible root, then unregister the root. Pass the retained Node to registerNode. The registration check sees the frozen 'visible' state and accepts the record, while ownership is installed on the same underlying machine that unregistering destroyed. The new record reads visible but its lifecycle refuses hide and destroy. Registration should refuse this destroyed machine.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: registration validates a frozen state while binding the live machine
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts

<!-- done: 7 findings, files read: 5 -->
