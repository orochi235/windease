## The window release fallback can miss a release stopped by a child
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: Use the CustomSeam story's window fallback in a host with a widget that stops pointerup propagation. If the seam loses pointer capture and the pointer is released over that widget, watchRelease listens in the bubble phase and misses the release. The seam stays active and retains its listeners until another termination path runs.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx
- size: function
- cause: release fallback defaults to bubble delivery
- confidence: sure

## A gesture can run its old end cleanup after a new gesture starts
- where: src/gesture.ts:214 (Gesture.end)
- scenario: A host handles onArm(null) by starting its queued next gesture. begin succeeds and publishes the next gesture immediately. The previous gesture then calls onEnd, so a host that initializes its pointer bookkeeping on begin and clears it in onEnd loses the new gesture's bookkeeping while the new gesture stays active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: begin is available before end callbacks finish
- confidence: sure

## History accepts async restore callbacks that can change the document after undo fails
- where: src/history.ts:60 (HistoryController.undo and redo)
- scenario: Wrap the documented in-place deserialize restore in an async callback that awaits a document fetch before applying the snapshot. Both undo and redo accept this callback at compile time. They invoke it, throw, and rewind the history cursor as soon as it returns its promise. The callback then resumes and applies the snapshot after history's suppression scope has ended, leaving the document and history out of sync. Store.transact already checks the return type of a synchronous callback at compile time.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: design
- cause: contextual void permits promise-returning functions
- confidence: sure

## Gesture commits accept async callbacks that can complete after cancellation
- where: src/gesture.ts:19 (GestureOptions.commit and Gesture.release)
- scenario: A custom seam makes commit async to await a confirmation before changing the store. Its callback typechecks, but release invokes it and then throws on the returned promise, calls onEnd('cancel'), and closes the undo transaction. When confirmation resolves, the change runs outside the gesture and its undo bracket.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts, src/store/core.ts
- size: design
- cause: contextual void permits promise-returning commits
- confidence: sure

## An insertion preview invents a pane after its source disappears
- where: src/layout-node-adapter.ts:283 (runStrategyForContainer)
- scenario: Use DragEngine with a ContainerHost and leave the pointer over an accepted strip insertion while an application update unregisters the source. Before the next drag sample the host can still hold the accepted preview with only insertId. The missing source skips item projection but withPreviewItem constructs a bare item anyway, so the strip keeps space open and can report an active preview for a pane that cannot drop. An explicit insertItem can still support an intentional synthetic preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unresolved source still enters insertion projection
- confidence: sure

## A projected hidden survivor loses its slot when an insertion precedes it
- where: src/layout-node-adapter.ts:371 (runStrategyForContainer)
- scenario: In a strip with neighbor resize and hide overshoot, drag a visible pane out of an autoUnsplit group into the same outer strip, before the group's slot. The group's only other child is hidden. The preview's position map uses the group ID, whereas its hidden item uses the survivor ID. The one visible child inserted before the slot never advances the hidden item's before index, so its reveal handle appears before that child and jumps after it on drop. The same key mismatch bypasses the gap adjustment when a pinned insertion supplies insertOrder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected order and hidden items use different IDs for the slot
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

<!-- done: 6 findings, files read: 12 -->

