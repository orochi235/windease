## A release watcher misses pointer events stopped before they bubble to the window
- where: src/gesture-dom.ts:50 (watchRelease)
- scenario: A host uses the public helper with default options as a lost-capture fallback. The released pointer is over a widget whose pointerup handler stops propagation. The window never sees the release, so the gesture stays active and the watch remains installed. The fallback should observe the release before the widget can consume it.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: release watcher defaults to the bubble phase
- confidence: sure

## An asynchronous undo restore can change the document after history rejects it
- where: src/history.ts:89 (HistoryController.visit)
- scenario: A host passes an async restore that loads assets before hydrating the snapshot. The callback type accepts it. Undo throws and resets the cursor, but the callback continues after the await and hydrates the earlier snapshot with history recording enabled. The store can move to the earlier document and append it as a new edit even though undo failed.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: void restore signature accepts async functions and the runtime check runs after invocation
- confidence: sure

## An asynchronous gesture commit can mutate the store after the gesture reports cancellation
- where: src/gesture.ts:176 (Gesture.release)
- scenario: A host supplies an async commit that awaits confirmation before moving a pane. The callback type accepts it. Release throws and ends as canceled, closing any undo transaction. When confirmation resolves, the callback still moves the pane outside that transaction. The public commit type should reject this callback.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void commit signature accepts async functions and the runtime check runs after invocation
- confidence: sure

## Refreshing an equivalent arm from a subscriber makes offer report failure
- where: src/gesture.ts:127 (Gesture.offer)
- scenario: A gesture compares targets by ID. A state subscriber sees the initial offer for a pane and immediately offers that same pane with refreshed geometry once. The nested offer succeeds and the pane remains armed, but the initial offer returns false to the host. A host that uses the return value to draw acceptance displays a refusal for the pane that release will commit.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: snapshot identity check also rejects an equivalent arm in the same gesture
- confidence: sure

## A preview passes the dragged child's old pin to the destination strategy
- where: src/layout-node-adapter.ts:321 (runStrategyForContainer)
- scenario: Drag a child pinned at slot 2 into an empty destination that permits pinning. A consumer strategy reads the documented placement.pinned field. The projected item still says 2 even though the drop will pin it at 0. A destination that disallows pinning still sees the old pin during preview although the move clears it. The preview should supply the placement that the strategy will see after the move.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: preview splices the source's placement without projecting the landed pin
- confidence: sure

## A stale full preview order can put a hidden pane's reveal handle at the wrong seam
- where: src/layout-node-adapter.ts:337 (runStrategyForContainer)
- scenario: A preview moves A after B with a full insertOrder of [B, A]. Before the next hover sample, the host inserts a hidden H between A and B in the live order. The full order still accounts for every visible item and passes the length check, but gaps has no entry for H. H keeps a before count of 1 even though moving A after B will leave H before both panes. The strip receives the wrong gap for its reveal handle.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: full-order validation compares only visible item counts
- confidence: sure

## A split preview forwards an insertion index the split contract says to ignore
- where: src/layout-node-adapter.ts:278 (runStrategyForContainer)
- scenario: A headless host reuses its insertion preview when the pointer crosses into a split edge and supplies both split and insertIndex, as LayoutPreview allows. A custom layout that uses the insertion index for its preview geometry sees the old index even though the split has already projected a replacement in the onto-pane's slot. The same split can be drawn at different coordinates depending on the preceding insertion hover.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: split preview removes the cell option but retains the insertion index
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
