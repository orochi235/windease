## Unsubscribing the last listener retains the event name indefinitely

- where: src/events.ts:22 (TypedEmitter.on)
- scenario: A host uses the default string-keyed emitter to subscribe to each open document by ID and unsubscribes on close. Every closed document leaves its string key and an empty Set reachable for the lifetime of the emitter.
- evidence: read
- severity: medium
- fix: src/events.ts
- size: line
- cause: unsubscribe never removes an empty listener set from the map
- confidence: sure

## Reattaching a listener during dispatch can make emit loop forever

- where: src/events.ts:30 (TypedEmitter.emit)
- scenario: A listener tears down and rebuilds its subscription in response to an update, registering the same callback again. The live Set iterator visits the reinserted callback again during the same emit, and the rebuild repeats indefinitely.
- evidence: read
- severity: medium
- fix: src/events.ts
- size: function
- cause: dispatch iterates a Set that callbacks can mutate
- confidence: sure

## Inherited table keys are treated as FSM transitions

- where: src/fsm.ts:35 (Machine.can and Machine.send)
- scenario: Define a Machine with string event names and a plain object transition row containing only 'start'. Calling can('toString') returns true and send('toString') assigns Object.prototype.toString to the state before notifying subscribers, although the table declares no such transition.
- evidence: read
- severity: low
- fix: src/fsm.ts
- size: function
- cause: transition lookup accepts inherited properties
- confidence: sure

## A failed release reports a committed gesture

- where: src/gesture.ts:127 (Gesture.release)
- scenario: Arm a target and release it after a permission change makes the store operation in commit throw LockedError. release propagates the error but still calls onEnd('commit'), so a host treating that notification as success reports a change that never occurred.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: finally unconditionally reports commit
- confidence: sure

## One unsubscribe can remove another event subscription

- where: src/events.ts:21 (TypedEmitter.on)
- scenario: Two owners subscribe the same shared callback to an event. Disposing one owner deletes the Set entry, so the other owner stops receiving events despite still holding an active subscription. An old disposer can also delete that callback after it is subscribed again.
- evidence: read
- severity: medium
- fix: src/events.ts
- size: function
- cause: registration lifetime is keyed by callback identity
- confidence: sure

## A throwing transit subscriber can leave a node between parents

- where: src/fsm.ts:44 (Machine.send)
- scenario: Subscribe to a node's transit machine to update another component, and have the callback throw when it sees 'claiming'. During moveNode the old parent has already lost the child when this notification runs. The throw stops the move before membership or the destination order is updated, leaving the child pointing at a parent that no longer lists it.
- evidence: read
- severity: high
- fix: src/fsm.ts
- size: function
- cause: observer exceptions escape after a transition mutates state
- confidence: sure

## Stopping pointer event propagation can bypass the window release fallback

- where: src/gesture-dom.ts:41 (watchRelease)
- scenario: A DragController loses pointer capture and the pointer is released over a widget that stops pointerup propagation in its DOM listener. The controller uses the default bubble-phase watcher, so the release reaches neither the original handle nor the window listener. The drag can remain active and block the next one.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: line
- cause: release fallback listens after descendant bubble handlers
- confidence: sure

## Release commits a target whose permission was revoked after arming

- where: src/gesture.ts:115 (Gesture.release)
- scenario: Arm a strip seam to hide its neighboring pane, set lock.hide on the pane before pointerup, and release without another move. Gesture calls commitBury without rechecking the live permits predicate. commitBury can restore earlier placement sizes before hideNode throws LockedError, leaving those writes behind after the failed release.
- evidence: read
- severity: medium
- fix: src/gesture.ts, src/layout/seam-bury.ts
- size: function
- cause: release uses an arm-time permission result
- confidence: sure

## Cancelling from a commit callback ends one gesture twice

- where: src/gesture.ts:127 (Gesture.release)
- scenario: A host's commit synchronously tears down the gesture owner, whose teardown calls cancel. The gesture is still active during commit, so teardown emits onEnd('cancel'). The release finally block then emits onEnd('commit') for the same gesture, violating the once-per-gesture callback contract.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: release finalization does not account for synchronous cancellation
- confidence: sure

## An undefined snapshot is indistinguishable from exhausted history

- where: src/history.ts:47 (HistoryController.undo and redo)
- scenario: An editor stores the selected item as HistoryController<string | undefined>, where undefined means no selection. After pushing undefined and then an item ID, undo advances to the deselected entry but returns the same sentinel as an unavailable undo. A consumer using the return result to decide whether to restore leaves the item selected while the history cursor has advanced.
- evidence: read
- severity: low
- fix: src/history.ts
- size: design
- cause: a valid snapshot value doubles as the absence sentinel
- confidence: sure

## Insert previews discard the incoming pane's layout inputs

- where: src/layout-node-adapter.ts:136 (runStrategyForContainer)
- scenario: Drag a pane with placement.size.w of 180 from one strip to another. The fallback preview supplies an ID-only ghost, so the target strip gives it a share of the available width. The actual move carries the 180px placement size, so the pane and its siblings jump when dropped.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/layout/preview-items.ts
- size: function
- cause: external preview projects an ID instead of the source node
- confidence: sure

## The live first-tree demo masks an example that fails type checking

- where: src/guide/demos.tsx:8 (FirstTree)
- scenario: Copy the adjacent chapter's React example into a TypeScript app. Its literal Panel IDs are strings while PanelProps requires branded NodeId values. The live example renders because it uses asNodeId, despite its claim to be the same snippet.
- evidence: read
- severity: medium
- fix: src/guide/01-02-first-tree.stories.mdx
- size: line
- cause: the displayed snippet differs from the compiled demo
- confidence: sure

## The invariant error documentation misclassifies rejected caller input

- where: src/errors.ts:220 (InvariantViolationError)
- scenario: A caller passes a placement patch containing pinned, which the public record type permits. patchPlacement rejects it with InvariantViolationError and code pinned-reserved before any invariant is broken. An error handler following this class's documentation would report a library fault for an invalid caller operation.
- evidence: read
- severity: low
- fix: src/errors.ts
- size: line
- cause: the class documentation describes only internal invariant failures
- confidence: sure

## Files read

src/errors.ts
src/events.ts
src/fsm.ts
src/gesture-dom.ts
src/gesture.ts
src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/layout-node-adapter.ts

<!-- done: 13 findings, files read: 12 -->
