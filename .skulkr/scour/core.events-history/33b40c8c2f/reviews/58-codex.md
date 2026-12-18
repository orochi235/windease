## Nested strip resize checks apply capacity before zoom
- where: src/layout-node-adapter.ts:273 (hasLockedStripDescendant)
- scenario: Place a nested strip in an outer strip, set the nested strip to maxItems: 1, and zoom its second visible child. If that child has lock.resize, the inner strip still draws it because zoom precedes capacity in src/layout/strip/layout.ts. The outer strip drops that child from its lock check before looking for zoom and permits resizing it through the parent seam. Conversely, if only the first child is locked, the outer seam is blocked by a child that zoom hides.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: inconsistent capacity and zoom ordering
- confidence: sure

## A gesture reports cancellation after a committed store change whose event delivery loops
- where: src/gesture.ts:227 (Gesture.release)
- scenario: A gesture uses store.transact as its undo wrapper and its commit patches placement. Two store listeners repeatedly respond to placement changes until the store throws event-loop. The transaction and listener changes already stand, but release invokes onEnd('cancel'). The gesture should finish as committed while preserving the delivery error.
- evidence: read
- severity: low
- fix: src/store/transaction.ts
- size: function
- cause: post-commit delivery failure treated as rollback
- confidence: sure

## History treats delivery failures from unrelated work as successful restores
- where: src/history.ts:136 (HistoryController.visit)
- scenario: An undo restore callback first updates a second store used for UI state, then deserializes the snapshot into the document store. If the first update's listeners trigger event-loop, deserialize is never reached. The history cursor still moves backward while the document remains at the newer snapshot, and a retry skips that entry.
- evidence: read
- severity: low
- fix: src/store/transaction.ts
- size: design
- cause: error code used as proof that the snapshot was applied
- confidence: sure

## Nested strip resize checks ignore the active flowed page and extent-based overflow
- where: src/layout-node-adapter.ts:270 (hasLockedStripDescendant)
- scenario: Wrap the inner strip in pageStrategy(stripStrategy) with mode: 'flowed' and inner.maxItems: 1. With two children and page 1 selected, the second child is drawn. The resize check applies maxItems to both pages at once and protects the first child instead. A similar mismatch occurs on a plain inner strip with overflowMode: 'unplaced' when its viewport fits only the first child: a resize lock on the withheld second child still blocks the outer seam.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: design
- cause: visibility inferred from arrangement membership and count alone
- confidence: sure

## Pointer sessions miss capture loss inside closed shadow roots
- where: src/gesture-dom.ts:283 (onLostCapture)
- scenario: Bind an affordance inside a closed shadow root, as a host can do with AffordanceHandle, and let its session capture the pointer. While the pointer is down, another element takes that capture. A window listener sees the closed shadow host as the event target and first visible composed-path entry. Because the original affordance is still connected, the session ignores the loss and keeps following the press, potentially committing on release despite the default cancel-on-loss option.
- evidence: read
- severity: low
- size: function
- cause: capture identity checked from outside the closed shadow root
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

<!-- done: 5 findings, files read: 13 -->
