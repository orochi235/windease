## A pinned arrival jumps to its old parent's pin when its source group prunes
- where: src/layout-node-adapter.ts:396 (runStrategyForContainer)
- scenario: A strip displays an auto-pruning group G followed by panes A and B. G's only child S is pinned at 0 inside G. Drag S to the end of the strip. The tentative insertion first lands S after B, but preview pruning then preserves S at the old pin 0 and draws S before A. The store pins S at the destination slot before pruning G, leaving A, B, S.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts (reuse its landed-pin projection)
- size: function
- cause: source-local pin reused after tentative insertion
- confidence: sure

## Split preview exposes the original pin after the wrapper's pin has clamped
- where: src/layout-node-adapter.ts:243 (projectDropChildren)
- scenario: In a root strip with children S and T, pin T at index 1 and preview splitting S onto T. The projected outer item for T occupies index 0 but still tells the parent strategy its pin is 1. The committed wrapper is pinned at 0. A custom strategy that uses projected pin metadata receives different inputs for preview and commit.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: pin-aware order without corresponding placement update
- confidence: sure

## Previewed stack fallback selects a tab using the seam before pins reroute it
- where: src/layout-node-adapter.ts:433 (runStrategyForContainer)
- scenario: A stack has child order G, P, B, with G active, P pinned at 1, and fallback set to 'next'. The host previews inserting S, the only child of auto-pruning G, at seam 1. The preview calculates the fallback with G, S, P, B and selects S. The move routes S around P, producing G, P, S, B before G is pruned, so unregistering G selects P.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: fallback uses the raw requested slot instead of the landed order
- confidence: sure

## A hidden drag source still occupies space in a retained layout preview
- where: src/layout-node-adapter.ts:364 (runStrategyForContainer)
- scenario: A headless host previews dragging one visible strip pane to a new slot. A host command hides that pane before the drag ends, while the last preview is still installed. The next projection puts the pane in the hidden list, then uses the truth record to synthesize a visible insert item for the same ID. It can draw both a reserved pane slot and a reveal seam, even though drag acceptance rejects a hidden source.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts (apply the same live-source eligibility on the fast path)
- size: function
- cause: live preview excludes destroyed sources but admits hidden sources
- confidence: sure

## A lifecycle entry callback can run after its state has already been exited
- where: src/fsm.ts:87 (Machine.send)
- scenario: Register a node with a custom lifecycle machine that starts a refresh timer on entry to visible and stops it on entry to hidden. A synchronous node.transitioned listener hides the pane as soon as it becomes visible. The store observer runs before the visible entry callback, so the nested hide runs its cleanup first and the outer send then starts a timer for a hidden pane.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts (preserve transition publication and nested observer semantics)
- size: design
- cause: a reentrant observer can advance state ahead of the pending entry hook
- confidence: sure

## The default window release watcher misses releases stopped by nested widgets
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: Use the exported watcher as the lost-capture safety net, with its default options as in CustomSeam.stories.tsx. After capture is lost, release over a widget that stops pointerup propagation in its own handler. The bubbling window listener never sees the release, so the gesture stays active and its release listeners stay attached. A capture-phase watcher sees the release before the widget handles it.
- evidence: read
- severity: medium
- fix: src/react/stories/CustomSeam.stories.tsx (if opting into capture at the call site)
- size: line
- cause: safety-net listener defaults to the bubbling phase
- confidence: sure

## Undo and redo accept asynchronous restore callbacks at compile time
- where: src/history.ts:59 (HistoryController.undo and HistoryController.redo)
- scenario: An editor passes an async restore callback that awaits document data and then rehydrates the editor. The callback typechecks through the void return type. The runtime starts the callback, throws, and restores the prior history cursor. When the data arrives, the callback can still replace the document and generate history pushes after restore suppression has ended. The callback type should catch this before the restore can start.
- evidence: read
- severity: medium
- fix: src/store/core.ts (reuse or relocate SynchronousCallback)
- size: design
- cause: TypeScript void return types accept promise-returning callbacks
- confidence: sure

## Gesture accepts asynchronous commits that can mutate after cancellation
- where: src/gesture.ts:19 (GestureOptions.commit and GestureOptions.undo.transact)
- scenario: A custom gesture passes an async commit that awaits confirmation before moving a pane. The callback typechecks. Releasing starts the callback and then throws async-store-callback and ends the gesture as canceled. Confirmation can still resume the move after cancellation, outside the undo transaction. The callback type should reject the async commit when the gesture is defined.
- evidence: read
- severity: medium
- fix: src/store/core.ts, src/react/useGesture.ts (share the synchronous callback type and carry it through the React hook)
- size: design
- cause: TypeScript void return types accept promise-returning callbacks
- confidence: sure

## Cross-container split preview drops the dragged pane's measured content size
- where: src/layout-node-adapter.ts:507 (runStrategyForContainer)
- scenario: Drag a pane with hints.sizing.w set to 'content' and a fixed intrinsic width from one container onto another for a horizontal split. The source host already measured the pane, but the split projection looks it up only in the destination host's natural-size map. The new strip's preview therefore allocates space using the unmeasured fallback. After release and measurement in the new strip, the pane takes its content width and the seam jumps.
- evidence: read
- severity: medium
- fix: src/container-host/state.ts, src/react/dnd/useDropPreview.ts (carry the source measurement into the projection)
- size: design
- cause: split projection uses only destination-local measurements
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

<!-- done: 9 findings, files read: 12 -->
