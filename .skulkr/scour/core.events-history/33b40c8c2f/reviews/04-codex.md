## An inherited event name can corrupt a machine's state
- where: src/fsm.ts:38 (Machine.send)
- scenario: A host uses the public default string event type and sends an unmapped action named "toString" to a machine with an ordinary object transition row. Both can and send report acceptance, and send puts Object.prototype.toString into the state instead of refusing the action and preserving the current state.
- evidence: read
- severity: medium
- fix: src/fsm.ts
- size: function
- cause: transition lookups consult the prototype chain
- confidence: sure

## Unsubscribing leaves abandoned event names in the emitter
- where: src/events.ts:23 (TypedEmitter.on)
- scenario: A host uses the default string event map to subscribe to per-document event names and unsubscribes when each document closes. The last unsubscribe empties the Set, but the long-lived emitter retains each distinct document's event name and an empty Set indefinitely.
- evidence: read
- severity: low
- fix: src/events.ts
- size: function
- cause: empty listener buckets are retained
- confidence: sure

## A thrown commit reports a committed gesture
- where: src/gesture.ts:127 (Gesture.release)
- scenario: A custom gesture uses a store mutation as its commit, and the store rejects the mutation after the affected node becomes locked between arming and release. The call throws and changes no node, but onEnd receives commit, even though the armed action failed.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: commit outcome is hardcoded in teardown
- confidence: sure

## Replacing a listener from inside its callback can hang event dispatch
- where: src/events.ts:30 (TypedEmitter.emit)
- scenario: A mounted integration updates its event subscription synchronously after handling an event, using the old unsubscribe and registering a fresh closure for the same event. The live Set iterator visits the replacement in the same emission. If handling the event repeats the update, emit loops indefinitely, instead of delivering the current event once and using the replacement for subsequent events.
- evidence: read
- severity: medium
- fix: src/events.ts
- size: function
- cause: dispatch iterates a collection that callbacks can extend
- confidence: sure

## Two unsubscribe handles can remove the same registration
- where: src/events.ts:21 (TypedEmitter.on)
- scenario: Two consumers register the same imported callback for a store event. When one unmounts and calls the unsubscribe returned by its on call, the other stops receiving the event too. Each on call returns its own unsubscribe, but both handles control one Set entry.
- evidence: read
- severity: low
- fix: src/events.ts
- size: design
- cause: registrations are keyed by callback identity
- confidence: sure

## A throwing lifecycle subscriber can leave the store halfway through hiding a pane
- where: src/fsm.ts:44 (Machine.send)
- scenario: A host subscribes to the lifecycle machine of the currently focused pane and its callback throws on hidden. hideNode has already changed the machine state, then unwinds before publishing the change or moving focus to a successor. The hidden pane remains focused, and retrying hide hits the already-hidden state.
- evidence: read
- severity: medium
- fix: src/fsm.ts
- size: function
- cause: observer exceptions escape after committing the transition
- confidence: sure

## Stopping a PointerUp from bubbling can strand an active drag
- where: src/gesture-dom.ts:41 (watchRelease)
- scenario: Pointer capture is lost and the user releases over an embedded widget whose pointerup handler stops propagation, a common way to isolate widget input. The window fallback used by DragController and trackPress defaults to bubble phase, so neither observes the release, the drag remains active, and subsequent drags are refused.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts, src/dnd/DragController.ts, src/react/dnd/pointerDrag.ts
- size: function
- cause: the release fallback depends on event bubbling
- confidence: sure

## Synchronously canceling during commit calls onEnd twice
- where: src/gesture.ts:127 (Gesture.release)
- scenario: A host's gesture commit hides a pane and a synchronous node.transitioned listener calls gesture.cancel to clear gestures involving hidden panes. Because commit runs while the gesture is active, cancel calls onEnd. The release finally block then calls onEnd again for the same gesture, with the opposite outcome. If the host starts a new gesture during the first onEnd, the old release resets that one too.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: release teardown has no guard against a reentrant end
- confidence: sure

## An equivalent target can change the announcement without updating subscribers
- where: src/gesture.ts:106 (Gesture.offer)
- scenario: A custom drop target uses same to compare destination IDs and describe to announce the destination plus the insertion position. Moving within the same destination offers a new target value and changes Gesture.state().message, but the useGesture subscriber never receives the change. React continues to announce the old position until the target identity changes or the gesture ends.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: state notifications are suppressed based solely on target identity
- confidence: sure

## An unchanged store transaction can erase redo history
- where: src/history.ts:88 (HistoryController.endTransaction)
- scenario: The host follows the documented transaction.begin and transaction.end wiring with serialize. After undo, a command runs in a transaction but makes no change, for example because a locked operation rejects before writing. Store emits transaction.end anyway. History appends a new snapshot of the current state and truncates the redo tail, although the user made no edit.
- evidence: read
- severity: medium
- fix: src/history.ts, src/guide/09-05-undo.stories.mdx, docs/concepts.md
- size: design
- cause: outer transaction end always appends a snapshot
- confidence: sure

## Cross-container previews omit placement and size data from the dragged pane
- where: src/layout-node-adapter.ts:136 (runStrategyForContainer)
- scenario: Drag a pane with placement.size.w of 200 into another horizontal strip. The target's fallback preview splices in an ID-only ghost, so strip allocates it a normal flexible slot. The actual move carries placement.size to the target and the pane snaps to 200px on release, displacing the remaining panes from the positions previewed.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/layout/preview-items.ts
- size: function
- cause: external preview items are built from the ID alone
- confidence: sure

## The live first-tree demo masks a type error in the example it claims to run
- where: src/guide/demos.tsx:10 (FirstTree)
- scenario: A TypeScript reader copies chapter 1.2's first React example. Its Panel id props are plain strings, which are rejected by PanelProps because the IDs must be branded NodeIds. The live demo mints IDs with asNodeId while claiming to use the same snippet, so the example appears verified even though the copy fails to typecheck.
- evidence: read
- severity: low
- fix: src/guide/01-02-first-tree.stories.mdx, src/guide/demos.tsx
- size: line
- cause: the rendered demo and the printed example are maintained separately
- confidence: sure

## Capability errors direct hosts to recreate nodes that can be promoted in place
- where: src/errors.ts:87 (CapabilityMissingError)
- scenario: A host tries to attach children to an existing leaf and checks the public error documentation after the container capability check fails. The documentation says the capabilities are fixed at construction and directs the host to createNode. Store.ensureContainer supports promoting that existing node while preserving its ID and position.
- evidence: read
- severity: low
- fix: src/errors.ts
- size: line
- cause: the error documentation predates container promotion
- confidence: sure

## A disarm callback can prevent gesture cleanup
- where: src/gesture.ts:141 (Gesture.end)
- scenario: A custom seam uses onArm to update the pane marker and onEnd to remove its window pointer and Escape listeners. The host's disarm callback throws when updating a pane already removed during commit. Gesture.end has already made the gesture idle but skips onEnd, leaving the window listeners installed. Calling cancel afterwards does nothing because the gesture is idle.
- evidence: read
- severity: medium
- fix: src/gesture.ts
- size: function
- cause: teardown callbacks run without guaranteeing onEnd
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

<!-- done: 14 findings, files read: 12 -->
