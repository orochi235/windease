## An async gesture commit can write after release reports cancellation
- where: src/gesture.ts:20 (GestureOptions.commit)
- scenario: A caller supplies an async commit that awaits an asset and then edits the store. The void callback type accepts it. Release starts the callback, detects its promise, throws and ends as cancelled, then the callback resumes and writes outside the gesture's undo transaction. The synchronous commit contract should reject this callback at the type boundary.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void callback accepts promises
- confidence: sure

## A reentrant release can commit an updated target under the original target's undo label
- where: src/gesture.ts:169 (Gesture.release)
- scenario: A gesture compares offers by item ID and uses the proposed destination for its undo label. Its label or permission hook offers a new destination for the same item. Release accepts the equivalent offer and commits the new destination, using the old destination's label or skipping the undo wrapper if the old label was undefined. The transaction decision should correspond to the target that commits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: label resolved before the target settles
- confidence: sure

## A no-op gesture transaction can erase redo history
- where: src/history.ts:125 (HistoryController.endTransaction)
- scenario: Wire the documented Store transaction events to a default HistoryController, undo one edit, and release a gesture whose permission is revoked by a transaction.begin listener. Gesture.release rechecks permission and skips the commit, but transaction.end pushes the original state again and truncates redo. This also occurs on a refused transaction that ends with the same snapshot object. Ending a transaction without an edit should preserve the redo tail.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchanged transaction end commits without an explicit comparator
- confidence: sure

## Insertion preview leaves hidden panes in the old order across a held slot
- where: src/layout-node-adapter.ts:502 (runStrategyWithOptions)
- scenario: A strip has childOrder [C, B, A, S], with C and S visible, B and A hidden, and A pinned at index 2. Preview moving S ahead of C. The settled child order is [S, C, A, B], but the hidden list stays [B, A], both with before=2. The strategy receives the wrong hidden order, so stable sorting by before retains the old reveal handle order until the drop commits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hidden offsets recomputed while iteration stays in original order
- confidence: sure

## A same-parent cell move that changes geometry can be reported as inactive
- where: src/layout-node-adapter.ts:552 (runStrategyWithOptions)
- scenario: A custom strategy handles a same-parent cell drop in layout by moving the dragged child's rect to preview.cell and leaves the optional isPreview field unset. The item order stays the same, so the adapter skips its baseline comparison. ContainerHost exposes the moved geometry with isPreview false, while its inferred preview for an equivalent insertion geometry change would be true.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview comparison gated on reorder or cell removal
- confidence: sure

## A split preview applies the parent slot's rotation channel to only one half
- where: src/layout-node-adapter.ts:668 (runStrategyWithOptions)
- scenario: A host draws a bowed strip using its per-item angle channel and previews a split on a tilted pane. The parent strategy computes the angle for the prospective wrapper under the onto-pane's ID. The adapter creates two flat rectangles and returns the original channels, so only the onto-pane's half receives the angle. After commit the parent angle rotates the whole wrapper and both panes together.
- evidence: read
- severity: low
- fix: src/layout/split-preview.ts
- size: design
- cause: flattening a split discards the shared parent-slot transform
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
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 6 findings, files read: 13 -->
