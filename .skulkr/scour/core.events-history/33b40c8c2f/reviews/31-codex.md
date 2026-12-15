## Async history restores typecheck and can change the document after undo has failed
- where: src/history.ts:59 (undo), src/history.ts:69 (redo)
- scenario: Pass an async restore that awaits loading document data and then hydrates the snapshot. TypeScript accepts it as a void-returning callback. The runtime throws and rolls the cursor back immediately, but the callback resumes and hydrates the older document with history suppression already lifted. The document and cursor can disagree, and restore-generated pushes can discard redo. The synchronous contract needs to reject async callbacks at the API boundary.
- evidence: read
- severity: medium
- fix: src/errors.ts
- size: design
- cause: void callback allows promises
- confidence: sure

## Async gesture commits typecheck and can apply a cancelled drop
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: A host supplies an async commit that awaits approval before moving the armed item. The callback satisfies the declared type. Release throws and announces cancellation, closing any undo transaction, but the move can still happen after approval. The synchronous commit and undo wrapper contracts need types that reject async implementations.
- evidence: read
- severity: medium
- fix: src/errors.ts, src/react/useGesture.ts
- size: design
- cause: void callback allows promises
- confidence: sure

## The default release watcher can strand a gesture when a host stops event propagation
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host copies the custom seam story's window watcher with only `targetWindow` supplied. During the gesture, capture is lost and the release lands over a widget whose pointerup handler stops propagation. The window's bubble listener never receives it, so the seam stays active and its release listeners stay installed. The default safety-net listener needs to see the release before descendant handlers can consume it.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx
- size: line
- cause: release fallback defaults to bubbling
- confidence: sure

## A split preview sends stale pin indices to the destination strategy
- where: src/layout-node-adapter.ts:224 (projectDropChildren)
- scenario: In a row with order [A, B, C] and C pinned at index 2, split A onto B. The outer layout receives [B, C] with C in slot 1 but `C.placement.pinned` still equal to 2. The acceptance projection supplies 1 for that same hover, and the committed row also stores 1. A custom layout using the documented index can draw the pinned pane in a different column during hover. The split wrapper's inherited pin can likewise remain stale when clamped.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: split projection adjusts order without updating placement
- confidence: sure

## Split preview keeps reporting the old outer affordance for the resized onto-pane
- where: src/layout-node-adapter.ts:530 (runStrategyForContainer)
- scenario: Split a desktop window left-to-right with title-band dragging enabled. The outer strategy returns a title-band handle for the provisional wrapper slot, keyed to the onto-pane. The adapter replaces that pane's rectangle with its smaller inner half and leaves the handle spanning the full slot. The host can draw an interactive handle across the dragged half that controls the real onto-pane, even though the new wrapper will own the outer handle on drop.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts
- size: function
- cause: split merges geometry without reconciling affordance ownership
- confidence: likely

## A same-slot insert can move a pane without marking the result as a preview
- where: src/layout-node-adapter.ts:440 (runStrategyForContainer)
- scenario: Use a custom layout that positions an explicitly celled child at its cell and otherwise uses its child-order slot. Drop the first child, currently in column 2, onto the insertion seam for its existing order slot. The adapter clears the cell and moves the pane to column 0, matching the commit with `clearCell`, but the IDs keep their order. The adapter skips its baseline comparison, leaving `isPreview` unset. React therefore treats the moved source as ordinary chrome during the live preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview detection only checks order changes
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
