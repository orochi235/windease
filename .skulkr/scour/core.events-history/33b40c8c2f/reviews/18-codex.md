## Window release watching misses pointer events stopped by a child
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host follows the README custom-gesture example and uses watchRelease with its default options. Capture is lost and the pointer is released over an application widget whose pointerup handler stops propagation → the window bubble listener never sees the release, leaving the gesture active. A fallback meant to survive lost capture should see that release.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts, README.md
- size: line
- cause: window fallback defaults to bubble phase
- confidence: sure

## Undo and redo accept async restore callbacks that can change the store after rejection
- where: src/history.ts:59 (HistoryController.undo and redo)
- scenario: A TypeScript caller adapts a snapshot restore to await loading application data before hydrating. The async callback typechecks and starts executing. Undo throws and restores the old cursor, then the callback resumes and hydrates the target snapshot after push suppression has ended. The public callback type should reject the asynchronous restore at compile time.
- evidence: read
- severity: medium
- fix: src/history.ts
- size: design
- cause: void callback return type accepts promises and the runtime check runs after invocation
- confidence: sure

## An insert preview jumps past its anchor when the source group is pruned
- where: src/layout-node-adapter.ts:304 (runStrategyForContainer)
- scenario: A strip contains an autoPrune group with sole child X, then panes B and C. Drag X to the seam before B. The engine reports visible seam 1 from the current outer order. The preview removes the emptied group and splices at 1, drawing B, X, C. The commit inserts X before B and then prunes the group, leaving X, B, C.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: function
- cause: the insertion seam is applied after its preceding slot was removed
- confidence: sure

## A trailing hidden pane previews its reveal handle on the wrong side of an insertion
- where: src/layout-node-adapter.ts:308 (runStrategyForContainer)
- scenario: A strip with resizeMode 'neighbor' and overshoot 'hide' contains visible A followed by hidden H. Drag X from another container onto the explicit seam after A. The commit translates that seam to immediately after A and produces A, X, H. The preview keeps H at visible slot 1 because the insertion ties its old gap, drawing its reveal handle between A and X instead of after X.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: function
- cause: a visible gap alone loses the underlying child-order anchor
- confidence: sure

## Same-container previews can move panes while the host reports that no preview is active
- where: src/layout-node-adapter.ts:327 (runStrategyForContainer)
- scenario: Reorder two panes with known sizes in a shelf using its default input order. The adapter splices the dragged pane before calling the strategy, so the shelf draws the new order. Shelf supplies no isPreview flag and the adapter only infers it for incoming panes. ContainerHost consequently reports false, and React omits its active preview and source markers even though the preview moved the panes.
- evidence: read
- severity: low
- fix: src/layout-node-adapter.ts
- size: line
- cause: fallback preview flag is gated on crossing a container boundary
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
