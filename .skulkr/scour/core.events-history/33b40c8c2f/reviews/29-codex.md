## TypedEmitter accepts a payload for the wrong member of a union event name
- where: src/events.ts:29 (TypedEmitter.emit)
- scenario: With a map of `{ saved: { id: string }; failed: { error: Error } }`, select the event using a conditional and call `emit(ok ? 'saved' : 'failed', { id })`. The call typechecks. On failure the listener receives a payload without its required Error and can throw when reading its message. The signature should require the event and payload to match even when the caller chooses the event at runtime.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: design
- cause: generic key and indexed payload lose their correlation when the key is a union
- confidence: sure

## The default release watcher misses pointer releases stopped by descendant handlers
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: Follow the README custom seam example and bind `watchRelease(pointerId, handlers)` without options. After capture is lost and the pointer is released over another widget whose pointerup handler stops propagation, the window bubble handler never runs. The seam remains active and its watcher remains bound. The default safety net should observe the release on capture, as the built-in seam callers already request.
- evidence: read
- severity: medium
- size: line
- cause: safety-net listeners default to the bubble phase
- confidence: sure

## An async gesture commit can mutate the store after the gesture reports cancellation
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: A custom seam uses `commit: async (id) => { await confirmClose(id); commitBury(store, affordance, id); }`. TypeScript accepts this for the void callback. Release invokes it, then throws and reports cancellation when it sees the promise. When confirmation resolves, the seam still closes outside the gesture's undo transaction. The callback type should reject async implementations before they start.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: a void callback accepts Promise-returning functions and the runtime guard runs after invocation
- confidence: sure

## An async history restore can change the document after undo already failed
- where: src/history.ts:59 (HistoryController.undo and redo)
- scenario: A host supplies `async (snap) => { await loadAssets(snap); deserialize(store, snap); }` to undo. The callback type accepts it and the repository's history tests use async callbacks directly. The runtime guard throws and resets the cursor, but hydration continues when assets load. The live document then shows the previous step while history still points to the newer step, and hydration events can record the restore as a new edit.
- evidence: read
- severity: medium
- fix: src/history.test.ts
- size: design
- cause: a void restore accepts async functions and the return-value check cannot stop a started callback
- confidence: sure

## A reentrant store event can run a machine's entry hook after that state has already been exited
- where: src/fsm.ts:77 (Machine.send)
- scenario: Register a node whose lifecycle machine starts polling in `onEnter.visible` and stops in `onEnter.hidden`. A host's `node.transitioned` listener immediately hides the node when the panel it belongs to is inactive. The store's lifecycle observer emits that event before the visible entry hook. The nested hide runs the hidden hook, then the outer show starts polling on the already-hidden node.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/focus/focus.ts
- size: design
- cause: observer-triggered transitions run their entry hooks before the outer transition's entry hook
- confidence: sure

## A split preview can reserve half a pane for a source that has disappeared
- where: src/layout-node-adapter.ts:363 (runStrategyForContainer)
- scenario: A host previews a split with a live source ID and no explicit `insertItem`, then the source is unregistered while that preview is still installed. The insertion branch checks for a missing or destroyed source, but the split branch only checks the onto pane. The child projection omits the source and `splitPreviewPlacements` substitutes a bare item for it, shrinking the onto pane and returning `isPreview: true` even though the split cannot commit.
- evidence: read
- severity: medium
- size: line
- cause: missing source validation on the split branch
- confidence: sure

## A grid cell release can change preview geometry without being marked as a preview
- where: src/layout-node-adapter.ts:440 (runStrategyForContainer)
- scenario: Use a grid-based custom strategy with `layout` and no `getDropPreview` or explicit `isPreview`. Drag a child with an assigned cell to an insertion seam that keeps its current child-order index. The insertion path removes the cell, matching the drop's `clearCell: true`, and the child flows to a different cell. Since the ID sequence is unchanged, the adapter skips the baseline geometry comparison. ContainerHost reports that the changed layout is ordinary and the renderer omits preview state.
- evidence: read
- severity: low
- size: function
- cause: inferred preview detection only compares geometry after a child-order change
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

<!-- done: 7 findings, files read: 12 -->
