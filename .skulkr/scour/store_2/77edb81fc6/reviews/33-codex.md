## Batch rehome leaves a stale selection when the selected tab is still mounted
- where: src/store/move/move-nodes.ts:207 (moveNodes)
- scenario: In a stack with order [A, B, C], fallback 'next', and activeId B, leave B mounted while A and C are visible. Moving just B with moveNodes (including through unregister rehome) leaves activeId B and displays A. Moving B with moveNode updates activeId to C under the same fallback.
- evidence: read
- severity: medium
- size: function
- cause: batch departure preselection excludes the named but unshown tab before the shared fallback can handle it
- confidence: sure

## A batch can omit a completed move when a departure hook moves another pane again
- where: src/store/move/move-nodes.ts:162 (moveNodes)
- scenario: Move visible A and B from S to T in a batch. A custom S strategy's depart hook for A calls store.moveNode(B, U). B is already a member of T, so the nested call reports T to U. The outer loop then finds B absent from T and skips its S to T event. Consumers of node.moved miss B's departure from S, which is also the event ContainerHost uses to schedule cleanup of its source placement control and natural measurement.
- evidence: read
- severity: medium
- size: function
- cause: batch movement events are derived from live order after participant callbacks can change it
- confidence: sure

## A destroy transition can run focus succession for a replacement with the same ID
- where: src/store/lifecycle.ts:181 (observeLifecycle)
- scenario: Send 'destroy' through a registered panel's lifecycle. Its parent's depart hook unregisters the destroyed record, registers and shows a replacement with the same ID, and focuses it. The outer observer resumes after the hook and calls succeedFocusLeaving with the reused ID, so focus leaves the live replacement as if it had been destroyed.
- evidence: read
- severity: medium
- size: line
- cause: the lifecycle observer checks record identity before the departure hook and then resumes by ID
- confidence: sure

## Files read
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts
src/store/patches.ts

<!-- done: 3 findings, files read: 11 -->
