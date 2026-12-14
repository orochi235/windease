## A prototype method is accepted as an FSM transition
- where: src/fsm.ts:34 (Machine.can), src/fsm.ts:39 (Machine.send)
- scenario: A host uses the default string event type to forward an action named "toString" to a machine whose current state's table is an ordinary object and has no such transition. can returns true and send installs Object.prototype.toString as the state. The action should return false and leave the state alone.
- evidence: read
- severity: medium
- size: function
- cause: inherited properties treated as transition entries
- confidence: sure

## Unsubscribing one consumer can remove another consumer's registration
- where: src/events.ts:21 (TypedEmitter.on)
- scenario: Two mounted views subscribe to one event using the same shared refresh function. Unmounting either view invokes its returned unsubscribe and the remaining view stops receiving the event. Each unsubscribe should end its own registration.
- evidence: read
- severity: medium
- size: function
- cause: subscriptions keyed by callback identity
- confidence: sure

## An emitter retains event names after their final subscription ends
- where: src/events.ts:23 (TypedEmitter.on)
- scenario: An app uses the public emitter's default string event map for per-document update channels and unsubscribes each channel on document close. The long-lived emitter keeps an empty set and the name for every document ever opened. Closing the last subscription should release the channel entry.
- evidence: read
- severity: medium
- size: function
- cause: empty listener sets retained in the map
- confidence: sure

## Replacing a listener during emission can trap dispatch in a loop
- where: src/events.ts:30 (TypedEmitter.emit)
- scenario: A listener refreshes its binding by unsubscribing itself and subscribing the same refresh callback again. The live Set iterator visits each reinserted entry during the same emit, so a single update never returns. A replacement subscription should wait for the next emission.
- evidence: read
- severity: medium
- size: function
- cause: iteration over a live mutable listener set
- confidence: sure

## A failed gesture commit is reported as a successful end
- where: src/gesture.ts:127 (Gesture.release)
- scenario: A custom gesture offers a node for an operation, then the host removes the node before release. The commit's store call throws for the missing node, but onEnd receives "commit" and a host can announce success for a change that never occurred. The gesture should end without reporting a successful commit.
- evidence: read
- severity: medium
- size: function
- cause: unconditional commit status in finally
- confidence: sure

## A throwing FSM subscriber can leave a store move half applied
- where: src/fsm.ts:44 (Machine.send)
- scenario: A host subscribes to a panel's transit machine to update a drag overlay. If the overlay subscriber throws on "beginClaim", Store.moveNode has already removed the panel from the old child order and has yet to update the parent reference or add it to the new order. The node becomes unreachable from either layout. Observer failure should leave the move able to finish and other subscribers able to run.
- evidence: read
- severity: medium
- size: function
- cause: subscriber exceptions escape after the state changes
- confidence: sure

## A gesture can notify its end twice when its commit triggers cancellation
- where: src/gesture.ts:113 (Gesture.release)
- scenario: A custom gesture commits by deleting a node. A synchronous host listener on node.unregistered calls gesture.cancel to tear down gestures targeting the deleted node. The cancel calls onEnd("cancel"), then release calls onEnd("commit") for the same gesture. The documented once-per-gesture cleanup should run once.
- evidence: read
- severity: medium
- size: design
- cause: cancellation can reenter an in-progress release
- confidence: sure

## A throwing gesture subscriber prevents end cleanup
- where: src/gesture.ts:140 (Gesture.end)
- scenario: A custom pointer adapter removes its window bindings in onEnd and subscribes a view to the gesture state. If the view's idle update throws on Escape, end sets IDLE but never reaches onEnd. Further cancels return early, leaving the bindings installed. Gesture teardown should run even when a view update fails.
- evidence: read
- severity: medium
- size: function
- cause: observer notification precedes unprotected teardown callbacks
- confidence: sure

## A child key handler can suppress the global Escape cancel
- where: src/gesture-dom.ts:16 (cancelOnEscape)
- scenario: A focusable editor inside a pane retains focus while the user drags a seam. The editor stops Escape propagation as part of dismissing its own UI, so the bubble listener on window never cancels the drag even though the helper promises Escape anywhere in the window.
- evidence: read
- severity: medium
- size: line
- cause: global cancel listens in the bubble phase
- confidence: sure

## The window release fallback can miss a release after capture is lost
- where: src/gesture-dom.ts:43 (watchRelease)
- scenario: A drag starts, its source element loses capture during a rerender, and the user releases over a widget that stops pointerup propagation. Both DragController's safety net and pointerDrag's window watcher use the default bubble phase. Neither sees the release, leaving the drag active and blocking a new one. The fallback should see the watched pointer's release before the widget handles it.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/react/dnd/pointerDrag.ts
- size: function
- cause: release watchers depend on bubbling
- confidence: sure

## Empty transactions consume undo entries and erase redo
- where: src/history.ts:88 (HistoryController.endTransaction)
- scenario: Wire history to both store transaction events as in src/store.policies.test.ts. Undo from B to A, then execute a transaction whose callback finds nothing to change and returns. The end handler serializes A again and commits it, discarding B and inserting an undo step that looks identical. A transaction with no change should leave both directions of history intact.
- evidence: read
- severity: medium
- size: design
- cause: outer transaction end commits without checking for change
- confidence: sure

## Undo cannot distinguish an undefined snapshot from an exhausted stack
- where: src/history.ts:47 (HistoryController.undo)
- scenario: An editor uses HistoryController<string | undefined> for its optional selection, pushes undefined for no selection and then a selected ID. Undo moves the cursor to the empty selection but returns the same value as an unavailable undo. A caller following the returned-snapshot contract cannot tell whether to clear selection or leave it alone. Redo has the same ambiguity when the later entry is undefined.
- evidence: read
- severity: low
- size: design
- cause: missing-entry sentinel also allowed as snapshot data
- confidence: sure

## Cross-container previews discard the dragged node's layout inputs
- where: src/layout-node-adapter.ts:136 (runStrategyForContainer)
- scenario: Drag a photo with hints.aspect from one container into a justified gallery. The fallback preview hands justifiedStrategy a ghost with only an ID, so it reports the photo unplaced and leaves no room for it. The drop preserves hints.aspect and lays out the photo. The preview should use the source node's aspect when the store has it.
- evidence: read
- severity: medium
- fix: src/layout/preview-items.ts
- size: function
- cause: cross-container preview substitutes an ID-only item
- confidence: sure

## The first-tree demo masks a type error in the example it claims to run
- where: src/guide/demos.tsx:8 (FirstTree)
- scenario: Paste the chapter 1.2 React example into a TypeScript app. Its Panel IDs are raw strings, but PanelProps.id requires NodeId, so neither pane typechecks. The live example uses asNodeId and adds an explicit viewport, so viewing the demo does not verify the pasted snippet. The snippets should share the required inputs.
- evidence: read
- severity: medium
- fix: src/guide/01-02-first-tree.stories.mdx
- size: function
- cause: displayed source maintained separately from running demo
- confidence: sure

## CapabilityMissingError documents the wrong error for a non-container parent
- where: src/errors.ts:85 (CapabilityMissingError)
- scenario: A host follows the exported class documentation and catches CapabilityMissingError when adding a child to an existing leaf. Store.registerNode throws InvariantViolationError with code "parent-not-container", so the host's documented catch misses the expected user error. The documented example and the thrown error should agree.
- evidence: read
- severity: low
- size: line
- cause: class documentation names a path using another error class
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

<!-- done: 15 findings, files read: 12 -->
