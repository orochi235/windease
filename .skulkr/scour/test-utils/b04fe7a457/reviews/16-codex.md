## Explicit source wrapper IDs can collide with the split wrapper ID
- where: src/test-utils/drop-outcome.ts:26 (planOf)
- scenario: Use the wrapped split fixture in src/dnd/structuralDrop.test.ts with both preview.split.wrapperId and sourceWrapperId set to the same unused ID. The source ID maker ignores the split ID reserved by planDrop, and retrying the explicit split ID returns the same ID again. Both helpers send a plan with two wrappers sharing one ID to the store, which refuses it during structural mutation. Conflicting explicit IDs should be rejected during planning, so planOf itself cannot return a plan that cannot be applied.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/plan.ts
- size: line
- cause: explicit ID makers ignore the other wrapper's reservation
- confidence: sure

## Recorded resize events can change after delivery
- where: src/test-utils/record-events.ts:32 (recordEvents)
- scenario: Follow the direct-emission fixture in src/test-utils/record-events.test.ts with seam.resized. Supply a mutable NodeId[] containing pane a as resized, then clear the array to reuse it for the next event. The recorder now reports no resized panes for the first event, even though it was emitted with a. The snapshot copies cascade descendant IDs but retains the caller's array for resized and held.
- evidence: read
- severity: low
- fix:
- size: line
- cause: aliased resize event arrays
- confidence: sure

## The bounded rotation contract accepts dropped IDs that are never reported
- where: src/test-utils/pack-contract.ts:85 (expectBoundedLayout)
- scenario: The bounded packing cases feed real packers more boxes than fit. If the bounded rotate path keeps the same valid placements but loses the unplaced list when carrying the upright result forward, the capacity comparison at line 440 still passes, along with its geometry and channel checks. The exact ID accounting test at line 282 exercises only the upright path. A caller using unplaced to render the remaining panes would silently lose those boxes. The common bounded assertion should check that every input ID occurs exactly once across the two outputs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounded checks validate geometry without reconciling input IDs
- confidence: sure

## Store snapshots cannot distinguish a replaced lifecycle subscription
- where: src/test-utils/store-state.ts:50 (captureStoreState)
- scenario: In the subscription fixture in src/test-utils/store-state.test.ts, take a snapshot with the existing attachment for A, then use the same writeSubscription API to replace A's attachment with a no-op. The two snapshots compare equal because writeSubscription does not change the version or any node field and the helper records only the map keys. A rollback that leaves the replacement under A instead of restoring the original attachment would pass the same equality check. Add subscription identity to the same-store rollback comparison while retaining the supported value comparison across distinct stores.
- evidence: read
- severity: low
- fix: src/test-utils/store-state.test.ts
- size: function
- cause: subscription entries reduced to keys
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/test-utils/strip-rows.ts

<!-- done: 4 findings, files read: 8 -->
