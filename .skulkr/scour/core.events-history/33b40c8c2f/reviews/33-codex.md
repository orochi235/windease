## The default release watcher can miss a release stopped by host UI
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A custom seam follows the README and calls watchRelease without options. After pointer capture is lost, the pointer comes up over a host widget whose pointerup handler stops propagation. The bubbling listener on window never runs, so the gesture stays active and the cleanup in onEnd never runs. The fallback should see the release in capture, as it does for the built-in drag and affordance callers.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release fallback defaults to the bubbling phase
- confidence: sure

## Gesture and history accept asynchronous writers that can mutate after cancellation
- where: src/gesture.ts:19 (GestureOptions), src/history.ts:59 (HistoryController.undo), src/history.ts:69 (HistoryController.redo)
- scenario: A host supplies an inline async commit or restore to await data before applying a store edit. The public void callback signatures accept it. The runtime detects the returned promise only after the callback starts, then cancels the gesture or rolls back the history cursor and lifts push suppression. The callback resumes and edits the store anyway, outside the intended undo step. The synchronous contract should reject the inline async callback at compile time, as Store.transact does.
- evidence: read
- severity: medium
- fix: src/history.test.ts
- size: design
- cause: void callback types accept promise-returning implementations
- confidence: sure

## A split preview still reserves space for a source that was removed
- where: src/layout-node-adapter.ts:363 (runStrategyForContainer)
- scenario: A headless host keeps its last split hover and unregisters the dragged pane before recomputing layout. Its preview supplies the pane ID and split intent without an insertItem, as in the existing adapter tests. Ordinary insertion rejects a missing source in this situation. Split reconstruction supplies no source item, but splitPreviewPlacements creates a bare item for the ID and strip lays it out. The target shrinks and the result still marks a preview for a drop that cannot commit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing-source validation only applies to insertion
- confidence: sure

## Reorder preview inference misses a change confined to sticky insets
- where: src/layout-node-adapter.ts:469 (runStrategyForContainer)
- scenario: A headless strategy uses fixed placement rectangles and assigns sticky insets by child order, for example to set which header stacks first on scroll. Reordering two headers changes the sticky map while every placement and numeric channel stays the same. The adapter leaves isPreview unset, so a ContainerHost treats the changed result as ordinary layout and its binding keeps the source chrome instead of switching to its preview ghost.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inferred preview comparison omits sticky geometry
- confidence: sure

## A split preview gives a pinned wrapper its obsolete slot index
- where: src/layout-node-adapter.ts:244 (projectDropChildren)
- scenario: In a three-pane row `[source, other, target]`, pin target at index 2 and split source onto it. The outer row shrinks to two children. The adapter puts the prospective wrapper at index 1 but sends `placement.pinned: 2` to the outer strategy. The committed wrapper carries pin 1. A custom strategy that reads the held slot therefore gets a different placement bag during the preview and after the drop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: order projection clamps the pin while item projection copies the old value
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
<!-- done: 5 findings, files read: 12 -->
