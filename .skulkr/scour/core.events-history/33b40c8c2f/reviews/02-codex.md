## An unconfigured event named "constructor" can corrupt a machine's state
- where: src/fsm.ts:39 (Machine.send)
- scenario: Define an ordinary two-state machine with an event union containing 'constructor' and leave that event unconfigured in the initial state's object-literal row. Machine.can('constructor') erroneously answers true and send('constructor') sets state to the inherited Object constructor. An unconfigured event should return false and leave the state alone.
- evidence: read
- severity: medium
- size: function
- cause: transition lookup accepts inherited properties
- confidence: sure

## An emitter retains an empty bucket for every unsubscribed event name
- where: src/events.ts:22 (TypedEmitter.on)
- scenario: Use the default string-keyed emitter for per-document change events on a long-lived host. Open and close documents with distinct identifiers, unsubscribing when each closes. The emitter keeps each distinct event name and empty Set indefinitely. It should reclaim the bucket when its last listener leaves.
- evidence: read
- severity: medium
- size: function
- cause: unsubscribe removes the callback but keeps its map entry
- confidence: sure

## Replacing a listener during dispatch can invoke it repeatedly in the same emission
- where: src/events.ts:30 (TypedEmitter.emit)
- scenario: A one-shot change callback unsubscribes itself and re-registers the same callback to wait for another change. The live Set iterator visits the re-added callback again during the same emit. Repeating that subscription pattern hangs dispatch. A subscription added during dispatch should wait for a later emission.
- evidence: read
- severity: medium
- size: function
- cause: dispatch iterates subscriptions as they are mutated
- confidence: sure

## A failed gesture commit is reported as a successful end
- where: src/gesture.ts:127 (Gesture.release)
- scenario: A headless host arms a target, then its commit callback throws because the target was deleted before release. Release propagates that error and still reports 'commit' to onEnd, so a host using the outcome to announce completion announces an action that did not happen.
- evidence: read
- severity: medium
- size: function
- cause: finally hardcodes the successful outcome
- confidence: sure

## Release can commit a target whose permission was revoked after arming
- where: src/gesture.ts:114 (Gesture.release)
- scenario: A seam arms a pane while it can be closed. The application adds a destroy lock before the user releases, with no intervening pointermove. The built-in affordance's permits callback would now refuse the pane, but release invokes commitBury and reaches a LockedError from the store. Release should recheck the armed target before invoking the commit.
- evidence: read
- severity: medium
- size: function
- cause: release trusts the permission verdict from the last offer
- confidence: sure

## Cancelling synchronously during a commit emits two end callbacks
- where: src/gesture.ts:127 (Gesture.release)
- scenario: A host's commit unregisters the target and a synchronous node.unregistered listener cancels any active gesture that targeted that node. The commit is still active, so cancel emits onEnd('cancel'). Release then emits onEnd('commit') for the same gesture. The callback contract promises one end per gesture.
- evidence: read
- severity: medium
- size: function
- cause: release finalizes unconditionally after a callback that can end the gesture
- confidence: sure

## A stopped pointer event defeats the default window release fallback
- where: src/gesture-dom.ts:41 (watchRelease)
- scenario: After losing pointer capture, a drag ends over an app widget whose pointerup handler stops propagation. DragController and pointerDrag use watchRelease with its default bubbling listener, so the release never reaches either the source element or the fallback and the session remains active.
- evidence: read
- severity: medium
- size: function
- cause: the fallback listens after descendant event handlers
- confidence: sure

## Escape in a focused widget can leave the gesture active
- where: src/gesture-dom.ts:16 (cancelOnEscape)
- scenario: A drag is active while focus remains in an editor that consumes Escape with stopPropagation. The window bubbling listener never sees Escape, despite the documented guarantee that cancellation works wherever focus is.
- evidence: read
- severity: medium
- size: line
- cause: Escape listener runs in the bubble phase
- confidence: sure

## An empty store transaction adds a duplicate undo step and clears redo
- where: src/history.ts:80 (HistoryController.endTransaction)
- scenario: Wire history to transaction.begin and transaction.end as in src/store.policies.test.ts, undo an edit, then run a transaction whose guarded callback returns without changing anything. endTransaction commits an identical snapshot, immediately discarding the redo entry and recording an undo step with no visible effect.
- evidence: read
- severity: medium
- size: design
- cause: transaction end commits without detecting whether the snapshot changed
- confidence: sure

## The first-tree demo hides type errors in the adjacent copyable example
- where: src/guide/demos.tsx:8 (FirstTree)
- scenario: Paste the chapter's displayed App into a TypeScript project. Its Panel ids are plain strings, while CommonBindingProps requires NodeId. The demo uses asNodeId for both ids and therefore renders without exposing the snippet's type error.
- evidence: read
- severity: medium
- fix: src/guide/01-02-first-tree.stories.mdx
- size: line
- cause: rendered demo and displayed source are maintained separately
- confidence: sure

## A cross-container preview drops the incoming pane's sizing hints
- where: src/layout-node-adapter.ts:136 (runStrategyForContainer)
- scenario: Preview moving a pane with hints.preferredSize from another container onto a shelf with space. The adapter passes only the destination's children to withPreviewItem, which inserts a ghost with only an id. The shelf reports the pane unplaced and previews the old layout. After dropping, it places the pane using its carried preferred size and can reflow the rest of the shelf.
- evidence: read
- severity: medium
- fix: src/layout/preview-items.ts
- size: function
- cause: the adapter synthesizes an id-only item for a source already available in the store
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

<!-- done: 11 findings, files read: 12 -->
