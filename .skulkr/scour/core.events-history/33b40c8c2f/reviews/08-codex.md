## Reentrant equivalent offers can leave the arm indicator on the old target
- where: src/gesture.ts:119 (Gesture.offer)
- scenario: A gesture has reported target A to its onArm handler, which draws the highlight. The next offer arms B, and a state subscriber immediately refreshes B with a new object C for the same target ID. The nested offer treats B and C as equivalent, and the outer offer skips its stale B callback. The highlight stays on A while release commits C.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: arm change detection uses unpublished callback state
- confidence: sure

## Ending one gesture can run its cleanup after the next gesture has armed
- where: src/gesture.ts:182 (Gesture.end)
- scenario: A host subscribes to idle to start and arm a queued gesture. Releasing the first armed gesture publishes idle synchronously. The subscriber begins and arms the second gesture, then the first gesture calls onArm(null) and onEnd. A host using those callbacks to clear its highlight and release its input bindings clears them for the still-active second gesture.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: idle notification precedes end callbacks
- confidence: sure

## A release is lost when the undo wrapper refreshes an equivalent target
- where: src/gesture.ts:141 (Gesture.release)
- scenario: A host arms a drop target object and defines same by target ID. Its undo transaction opens, and a transaction.begin observer refreshes the offer with a new object for the same valid target. Gesture.offer accepts the refresh without an arm change, but release compares object identity, skips the commit and ends as canceled. The refreshed equivalent target should still be eligible to commit after checking its current permissions.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: release uses identity for equivalent offers
- confidence: sure

## A rejected async event listener escapes the emitter's error handling
- where: src/events.ts:34 (TypedEmitter.emit)
- scenario: A store event listener is registered as an async callback to persist changes and awaits a save that rejects. The callback type accepts it, but emit discards the promise, so the documented logging never runs and the host receives an unhandled rejection. Other listeners can still be called synchronously while the failure is handled.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: listener error handling only observes synchronous throws
- confidence: sure

## A stopped pointerup strands a gesture using the documented release watcher
- where: src/gesture-dom.ts:42 (watchRelease)
- scenario: Use the Custom seam story's binding in an application that stops pointerup propagation on a containing widget, or lose capture and release over a widget that does so. The default window listener is in the bubble phase, so the matching release never reaches it. The seam remains active, leaves its listeners installed, and refuses the next press until canceled. The documented fallback should see this release.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: release safety net defaults to the bubble phase
- confidence: sure

## StrategyRejectionError is documented for a refusal that never throws it
- where: src/errors.ts:125 (StrategyRejectionError)
- scenario: A host follows the error guide to catch StrategyRejectionError when a target grid's canAccept rejects a full drop. The drag acceptance path returns false and the class is never thrown anywhere in the library. The host's exception handler cannot observe the refusal and needs documentation for the actual rejection path.
- evidence: read
- severity: low
- fix: src/guide/10-05-errors.stories.mdx
- size: line
- cause: error documentation describes an unused exception path
- confidence: sure

## Undo can skip the latest committed state during an open history transaction
- where: src/history.ts:54 (HistoryController.undo)
- scenario: A host records states A and B, starts an interactive transaction, and draws an uncommitted state C. The user invokes Undo before the gesture ends. canUndo is true but undo restores A, skipping B, and when the still-open gesture ends its final snapshot can truncate the redo branch. The controller should either defer traversal until the transaction closes or make the transaction itself the step undone.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: traversal and transaction state are independent
- confidence: sure

## An undefined snapshot is returned as the exhaustion sentinel
- where: src/history.ts:54 (HistoryController.undo)
- scenario: An editor uses HistoryController<Draft | undefined> to represent its empty document and pushes undefined before the first draft. The return-value form of undo moves the cursor to the empty document but returns the same undefined as an exhausted undo. A caller that applies only a returned snapshot sees nothing to restore and continues to display the draft while redo is already enabled.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: snapshot values overlap the traversal failure sentinel
- confidence: sure

## Splitting onto a pinned sibling previews the group in the wrong slot
- where: src/layout-node-adapter.ts:161 (runStrategyForContainer)
- scenario: In a four-pane strip ordered A, B, C, D, pin B to slot 1 and split A onto B. Preview filters out A and lays out the stand-in for B first. Commit's restoreWrappedSlot pins the wrapper to slot 1, so C takes the first slot and the pair occupies the second. The preview should show the same three slots as the committed arrangement.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: outer split projection removes the source without restoring the inherited pin
- confidence: sure

## Split preview drops the dragged half's sticky positioning
- where: src/layout-node-adapter.ts:231 (runStrategyForContainer)
- scenario: Scroll a strip with a sticky target pane and preview splitting another pane onto it. The simulated wrapper is keyed by the target ID, so the parent layout reports a sticky inset for that ID. The adapter adds the source half's rectangle but leaves the sticky map keyed only by the target. The target half stays in the fixed band, and the dragged half and its layout-mode overlay can scroll away. Both halves should stay together in the wrapper's fixed slot.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: function
- cause: split results copy rectangles without projecting slot-level sticky geometry
- confidence: sure

## Async machine subscriber failures become unhandled rejections
- where: src/fsm.ts:65 (Machine.deliver)
- scenario: A host subscribes to a lifecycle machine with an async callback that saves a pane when it becomes hidden. If the save rejects, the subscriber's void callback type accepts the function but delivery discards the promise and bypasses the synchronous catch. The host gets an unhandled rejection instead of the machine's subscriber error trace.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: subscriber error handling only observes synchronous throws
- confidence: sure

## A split preview leaves room for a source group that the drop will prune
- where: src/layout-node-adapter.ts:161 (runStrategyForContainer)
- scenario: A horizontal strip has two children, an unpinned auto-pruning group with one visible pane A, and pane B. Split A onto B in layout-preview mode. The adapter filters outer items by A's ID, so A's parent group remains in the outer preview and B's prospective group gets half the available width. On drop A leaves its group, the old group prunes, and B's new group takes the whole strip.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: split projection only removes a direct source and omits tree settlement
- confidence: sure

## Splitting a sole child beside its own container previews that container at full size
- where: src/layout-node-adapter.ts:205 (runStrategyForContainer)
- scenario: Under collapse({ to: 24 }), a visible group B contains only A and has no auto-prune or auto-unsplit. Split A onto B along the wrapper's main axis. The inner preview projects B from the current store, where A still keeps B open, and allocates B a normal pane. After the drop B and A are siblings, B is empty and the wrapper's layout gives it 24px.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: inner split projection evaluates collapse against the pre-drop tree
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
