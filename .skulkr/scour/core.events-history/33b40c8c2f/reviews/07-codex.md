## A nested transition reaches observers before the transition that triggered it

- where: src/fsm.ts:48 (Machine.send)
- scenario: An observer reacts to entering connecting by immediately sending a failure event that enters disconnected. A second observer that mirrors the next state receives disconnected and then connecting, leaving it showing connecting while the machine is disconnected.
- evidence: read
- severity: medium
- size: design
- cause: reentrant dispatch overtakes the outer notification
- confidence: sure

## Unsubscribing one machine subscription removes another registration

- where: src/fsm.ts:64 (Machine.subscribe)
- scenario: Two mounts share the same state-change handler and separately subscribe to a node's lifecycle. When one unmounts, its cleanup deletes the shared handler from the Set, so the remaining mount stops receiving transitions.
- evidence: read
- severity: low
- size: line
- cause: subscriptions are keyed by handler identity
- confidence: sure

## The default release watcher misses pointer releases stopped by another widget

- where: src/gesture-dom.ts:41 (watchRelease)
- scenario: The documented custom seam uses watchRelease without capture. After it loses capture, the pointer is released on a nested widget that stops pointerup propagation. The event never reaches the bubble listener on window and the seam stays active with its release bindings installed.
- evidence: read
- severity: medium
- size: line
- cause: fallback release listener defaults to the bubble phase
- confidence: sure

## Canceling from a gesture subscriber can leave the canceled target marked armed

- where: src/gesture.ts:111 (Gesture.offer)
- scenario: A host subscribes and cancels when an offered drop target is removed or otherwise becomes unavailable. The subscriber calls cancel during the arm notification, which clears onArm(null) and calls onEnd. The outer offer then calls onArm(target), restoring the host's armed marker on an idle gesture, and returns true.
- evidence: read
- severity: medium
- size: function
- cause: arm callback and return value use state saved before synchronous notification
- confidence: sure

## A release can commit after a transaction-begin listener cancels the gesture

- where: src/gesture.ts:133 (Gesture.release)
- scenario: A host uses store.transact for undo and a synchronous transaction.begin listener cancels the gesture, for example when switching the active workspace. The gesture ends as canceled, but the transaction callback still commits the old target and release returns true.
- evidence: read
- severity: medium
- size: function
- cause: generation check runs before the transaction begins
- confidence: sure

## A failed restore can leave an empty history with an undoable cursor

- where: src/history.ts:82 (HistoryController.visit)
- scenario: After three edits, an undo restore detects that its target document has been removed, clears that document's history, and throws. clear empties the stack, then visit restores the old cursor of 2. canUndo returns true, and the next undo can call the restore callback with undefined even for HistoryController<SerializedStore>.
- evidence: read
- severity: low
- size: function
- cause: restore failure rolls back the cursor after a reentrant stack reset
- confidence: sure

## History availability checks advertise operations that are blocked during restore

- where: src/history.ts:91 (HistoryController.canUndo and canRedo)
- scenario: The documented in-place deserialize restore synchronously notifies store subscribers. A subscriber checking whether it can undo again while stepping from the third entry to the second gets true, but an immediate undo call returns undefined because applying is true. The same disagreement occurs with redo.
- evidence: read
- severity: low
- size: line
- cause: availability checks omit the restore guard used by undo and redo
- confidence: sure

## DuplicateNodeError documentation misidentifies in-place hydration as an ID collision

- where: src/errors.ts:71 (DuplicateNodeError)
- scenario: A host restores a valid earlier snapshot with deserialize(store, snap) into a populated store containing the same node IDs. The error documentation describes this as the usual collision, but hydrate discards the old tree first. A duplicate inside the snapshot or a colliding graft can raise this error instead.
- evidence: read
- severity: low
- size: line
- cause: error documentation describes replacement hydration as additive registration
- confidence: sure

## The first-tree demo supplies the viewport omitted by its copyable example

- where: src/guide/demos.tsx:17 (FirstTree)
- scenario: Copy the chapter's App into a standard page without a sized mount element. Its root Zone fills its parent and its panes are absolutely positioned, leaving no height for the row. The guide's live demo produces a visible 420×160 row because it supplies a viewport the example omits.
- evidence: read
- severity: low
- fix: src/guide/01-02-first-tree.stories.mdx
- size: line
- cause: demo and documented snippet use different sizing inputs
- confidence: sure

## RunStrategyForContainer mixes a held published tree with the latest strategy config

- where: src/layout-node-adapter.ts:129 (runStrategyForContainer)
- scenario: A headless host selects its layout strategy from getNode and enables publication throttling. It switches a parent from one strategy to another and updates config before the parent record is published. The helper invokes the old published strategy on the old published children with the new strategy's config, so it can render incorrect geometry or throw if the old strategy requires its own config fields.
- evidence: read
- severity: medium
- size: function
- cause: options are fetched from truth while the child tree is read from published records
- confidence: sure

## An incoming preview drops the provided natural size for a content-sized pane

- where: src/layout-node-adapter.ts:156 (runStrategyForContainer)
- scenario: A headless host supplies a natural size map containing a content-sized pane dragged into a strip. Existing children receive their measurements, but the incoming pane is projected with nodeToLayoutItem and loses its available measurement. The preview sizes the pane from fallback inputs and can visibly jump when the drop commits and ordinary projection supplies its natural size.
- evidence: read
- severity: low
- size: line
- cause: incoming preview bypasses the measured child projection
- confidence: sure

## A throwing gesture subscriber can strand a gesture before its host binds release handlers

- where: src/gesture.ts:197 (Gesture.set)
- scenario: A custom pointer host calls begin and then binds watchRelease as in the README. A subscriber throws while drawing the active state. begin exits before the host can install the release watcher, later subscribers miss the start, and the next press is refused because the gesture is already active.
- evidence: read
- severity: medium
- size: function
- cause: subscriber exceptions escape after the state has changed
- confidence: sure

## A headless split preview can remove the dragged pane without showing the split

- where: src/layout-node-adapter.ts:144 (runStrategyForContainer)
- scenario: A headless caller passes a same-parent split preview to stripStrategy. The helper removes the source from items, then strip lays out the remaining panes and marks the result as a preview without splitting the target or placing the source. ContainerHost applies the extra split geometry after running this helper, so callers of the public helper alone receive an incomplete preview.
- evidence: read
- severity: low
- fix: src/container-host/compute.ts
- size: design
- cause: the helper projects the source removal but leaves split geometry to its host caller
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
