## A machine keeps its last transition’s unsubscribed listeners alive
- where: src/fsm.ts:119 (Machine.send)
- scenario: Subscribe a view callback to a long-lived machine, send a transition, then unmount the view and unsubscribe. The callback and its captured view state remain reachable through the machine’s latest transition until another transition happens, even after delivery has finished. Store-owned machines retain the same subscriber array via advance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: latest stores the delivery payload instead of a transition identity
- confidence: sure

## A nested layout filter can leave an unrelated outer seam locked
- where: src/layout-node-adapter.ts:135 (hasLockedStripDescendant)
- scenario: Mount an outer strip with a nested strip host whose includeChild filter shows one of two visible children. Set lock.resize on the filtered-out child and use an outer neighbor seam to resize the nested strip. The lock walk finds the filtered-out child and marks the entire nested strip fixed, even though that child has no layout box to resize. Follow the nested host’s child inclusion when projecting resize locks.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: descendant lock lookup checks lifecycle but skips the host filter
- confidence: sure

## Registering one node in two stores bypasses rollback in the first store
- where: src/fsm.ts:202 (Machine symbol-keyed ownership method)
- scenario: Register the same newly created root node in stores A and B, then call showNode inside A.transact and throw. Registration accepts the same Node in both stores, and the shared lifecycle machine uses B, its last owner, for the send. B commits while A is still in its transaction, and A’s rollback cannot restore the machine state journaled by B. Registration should refuse shared mutable machines before either store can mutate the other.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: multiple stores observe one mutable machine with a single current transaction owner
- confidence: sure

## Gesture accepts async commits that can write after cancellation
- where: src/gesture.ts:20 (GestureOptions.commit)
- scenario: Pass an async commit that awaits a permission request and then moves the pane. TypeScript accepts it as a void callback. release invokes it, detects its returned promise, and reports cancellation by throwing, but the already-started callback resumes after the request and moves the pane outside the release’s undo transaction. The commit type should reject the async callback before it can run.
- evidence: read
- severity: medium
- fix: src/react/useGesture.ts
- size: design
- cause: void return type accepts promise-returning functions
- confidence: sure

## Release rechecks permission but uses an outdated undo label for the same target
- where: src/gesture.ts:188 (Gesture.release)
- scenario: Arm a pane ID and use an undo label callback that reads the current drop mode. A custom synchronous undo wrapper switches from dropping to linking before invoking apply, and both modes permit the same pane ID. prepare rechecks permission but reuses the drop label by payload identity, so commit can perform the link under the already opened drop label. Recompute the label before deciding whether the release can commit inside that transaction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undo-label cache keyed only by the armed value
- confidence: sure

## Nested strip locks disappear when a strip is wrapped in Warp
- where: src/layout-node-adapter.ts:117 (isLayoutStrip)
- scenario: Put a horizontal strip inside a horizontal strip and lock resize on an inner pane. With the inner strip registered directly, the outer strategy receives a synthetic resize lock for that child container. Register the inner strategy as warp(stripStrategy, ...) and the same check stops at the wrapper, so the outer seam can change the nested strip’s width and resize its locked pane. The lock projection and its invalidation should recognize the forwarded strip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy name check ignores the wrapped strategy
- confidence: likely

## Landed previews omit the arrival flag for cross-container drops
- where: src/layout-node-adapter.ts:282 (landedPreview)
- scenario: Drag a pane from another container into a custom strategy that distinguishes incoming panes with preview.reorder === false. The trial includes the incoming pane, but the adapter omits reorder so the strategy takes its unspecified path. The built-in grid also checks for explicit false to apply its incoming capacity and fallback behavior. The adapter should forward false for a pane that belonged to another container before the drop.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: false is conditionally omitted from reconstructed preview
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
src/layout-tree.ts

<!-- done: 7 findings, files read: 14 -->
