## Explicit split and source wrapper IDs can collide after the planner retries
- where: src/test-utils/drop-outcome.ts:25 (planOf)
- scenario: In the wrapped split fixture from src/dnd/structuralDrop.test.ts, use the free ID `g1` both as `preview.split.wrapperId` and as the source wrapper override. The planner notices the collision and requests a new split ID with `g1` reserved, but the split maker returns `g1` again. Both helpers reach a duplicate-ID error instead of resolving the collision through the planner's reservation contract or rejecting the conflicting fixture arguments at the helper boundary.
- evidence: read
- severity: low
- fix: src/test-utils/drop-outcome.test.ts
- size: function
- cause: explicit ID maker ignores retry reservation
- confidence: sure

## Direct dispatch applies old-strategy patches after the hook swaps the parent's strategy
- where: src/test-utils/dispatch-strategy-affordance.ts:55 (dispatch)
- scenario: Extend the real-Store hook fixture in src/test-utils/dispatch-strategy-affordance.test.ts so its hook calls `store.setStrategy(root, 'grid')` and returns its usual paired 120px and 80px patches. Both children still belong to the parent, so the helper writes both patches. ContainerHost's dispatch path checks that the original strategy is still installed after the hook and skips those patches.
- evidence: read
- severity: low
- fix: src/test-utils/dispatch-strategy-affordance.test.ts
- size: function
- cause: unconditional strategy freshness check
- confidence: sure

## An event listener can rewrite the nested value that the recorder already captured
- where: src/test-utils/record-events.ts:36 (recordEvents)
- scenario: Record `node.metaChanged`, then call `setMeta(id, { tags: ['editor'] })`. A listener can narrow `changes.tags.to` with `Array.isArray` and append a tag, or a caller can append to its original tags array after the call. The recorded `to` then contains the appended tag when the test asserts on it, although the event carried only `editor` when captured. Copying the change entry leaves its nested value shared.
- evidence: read
- severity: low
- fix: src/test-utils/record-events.test.ts
- size: function
- cause: shallow copying of change values
- confidence: sure

## Rollback snapshots miss replacement of a lifecycle subscription under the same ID
- where: src/test-utils/store-state.ts:50 (captureStoreState)
- scenario: Reuse the store-state attachment fixture with a registered pane ID and replace its attachment via `writeSubscription(coreOf(store), pane, () => () => {})`. The ID set, version and node records all remain equal, while the real listener attachment has been replaced. The before and after snapshots compare equal, so the rollback assertion cannot distinguish a restored attachment from a leftover replacement.
- evidence: read
- severity: low
- fix: src/test-utils/store-state.test.ts
- size: function
- cause: snapshot records subscription keys without attachment identity
- confidence: sure

## The bounded packing oracle can pass when a packing path loses an item ID
- where: src/test-utils/pack-contract.ts:79 (expectBoundedLayout)
- scenario: In the existing rotation comparison with a 178×330 bin, the van load, and `pocket: { w: 50, h: 61 }`, a packer can omit its `unplaced` list for both upright and rotated results while keeping their placements and channels correct. The shared bounded oracle checks only the rectangles it got back, and the rotation case compares placement counts and channels. The separate partition test exercises neither pocket nor rotation, so this path can silently lose every ID that did not fit and still pass the contract.
- evidence: read
- severity: low
- size: function
- cause: bounded oracle validates geometry without validating ID partition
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

<!-- done: 5 findings, files read: 8 -->
