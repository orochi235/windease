## A synchronous entry callback exception escapes after the machine changes state
- where: src/fsm.ts:83 (Machine.send)
- scenario: A custom machine enters `connected` and its entry callback calls an application hook that throws. Subscribers still receive the transition, but the caller gets an exception instead of the accepted transition's boolean. If the same hook is async and rejects, the machine traces the error and returns true. The transition result should be consistent across the two callback forms.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: entry callback invocation precedes rejection handling and lacks a synchronous catch
- confidence: sure

## Gesture release can report cancellation after an async commit has already mutated state
- where: src/gesture.ts:19 (GestureOptions.commit)
- scenario: A host supplies `commit: async (id) => { store.hideNode(id); await save(); }`. TypeScript accepts the callback. Release hides the pane, then the synchronous-only guard throws and `onEnd` receives `cancel`. The callback contract should reject the async commit at the typed call site. The undo transaction callback has the same void return type and can execute the commit before its returned promise is rejected by the guard.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: synchronous-only callbacks are typed as void-returning
- confidence: sure

## A stopped pointerup can strand a gesture using the default release watcher
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host uses `watchRelease(pointerId, handlers)` as its fallback after losing capture. The pointer ends over a child widget whose pointerup handler stops propagation. The event reaches the window during capture, but the watcher defaults to bubble and never calls `up`, leaving the gesture active even though the pointer was released.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release fallback defaults to bubble phase
- confidence: sure

## Undo accepts a restore callback that can change the application before its cursor is reset
- where: src/history.ts:59 (HistoryController.undo)
- scenario: With snapshots A and B and the cursor on B, a host passes `async (snapshot) => { replaceStore(deserialize(snapshot)); await save(); }` to undo. This typechecks and installs A. After the callback returns its promise, the guard throws and the history restores its cursor to B. The app and history now disagree. Redo has the same callback type. The synchronous-only contract should reject this callback at the typed call site.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: restore callbacks are typed as void-returning
- confidence: sure

## The core entry point exports a DOM-measuring helper from outside the DOM adapters
- where: src/index.ts:59 (childRectsForContainer export)
- scenario: A host reaches the helper through the core barrel. Its implementation in `src/dnd/insertionIndex.ts` queries elements, reads attributes and calls `getBoundingClientRect` beside the arithmetic midpoint helpers. The DOM operations belong in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex.ts, src/dnd/insertionIndex-dom.ts
- size: function
- cause: DOM measurement lives in the shared insertion geometry module
- confidence: sure

## Reordering overlapping desktop panes changes their depth without marking a preview
- where: src/layout-node-adapter.ts:365 (runStrategyForContainer)
- scenario: Two existing desktop panes have explicit overlapping positions and keep their coordinates when the first is reordered after the second. The desktop layout swaps their depth values according to child order. The baseline check compares only x, y, width, height and turn, so the result leaves `isPreview` unset even though a different pane is on top. A host using that flag to replace the dragged pane with its ghost misses the accepted preview.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: placement comparison omits z
- confidence: sure

## A pruned active tab previews a different successor from the committed move
- where: src/layout-node-adapter.ts:262 (runStrategyForContainer)
- scenario: A stack has visible children A, group G and B, with G active, `fallback: 'next'`, and no `show: 'dropped'`. Drag G's only child into the stack after B. The preview removes the auto-pruned G from its items but leaves G as `activeId`, so the stack shows its first remaining child A. On commit, unregistering G applies the configured fallback and activates B.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: preview projects structural pruning without projecting selection fallback
- confidence: sure

## Async arm and end notifications can produce unhandled promise rejections
- where: src/gesture.ts:135 (Gesture.reportArm)
- scenario: A host uses an async `onArm` or `onEnd` notification that posts an announcement or saves a preference and the operation rejects. The callback type accepts the async function, but both notification paths discard its return value, leading to an unhandled rejection. Gesture state subscribers already observe and trace rejected listener promises.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: notification callbacks discard returned promises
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

<!-- done: 8 findings, files read: 12 -->
