## Direct affordance dispatch applies patches from a replaced strategy
- where: src/test-utils/dispatch-strategy-affordance.ts:49 (dispatch)
- scenario: A real-store fixture's dispatch hook calls store.setStrategy on its parent and returns a size patch for an existing child. The helper applies the old strategy's patch to the child under the replacement strategy. ContainerHost checks the strategy installation after the hook and discards that patch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement freshness callbacks always return true
- confidence: sure

## Recorded event values can change after delivery
- where: src/test-utils/record-events.ts:32 (recordEvents)
- scenario: Extend the recorder's direct-emission fixture to emit node.metaChanged with a changes.title.to object such as { text: 'before' }. A normal listener narrows that value to an object with a text property and sets it to 'after'. The log reports 'after' because it copied the change entry but retained the value object. An emission snapshot should report 'before'.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested event values are shared with listeners
- confidence: sure

## The bounded rotation contract accepts silently dropped boxes
- where: src/test-utils/pack-contract.ts:431 (describePackContract)
- scenario: A packer lays out the 11 pallets in the 235×590 bin with rotation enabled and leaves out the boxes that do not fit, but returns no unplaced list on that path. The rotation case checks placement count, bounds, shape and rotation while the exact-once check only runs with rotation off. The suite can pass even though the refused pallet IDs have disappeared from the result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounded result validation omits the placed/unplaced partition
- confidence: sure

## Store snapshots cannot detect a canceled publication timer
- where: src/test-utils/store-state.ts:57 (captureStoreState)
- scenario: The throttled drop-trial tests compare snapshots to check that pending flushes survive the trial. If rollback leaves the dirty episodes and published records intact but cancels the scheduled flush, both snapshots compare equal. Advancing the fixture's FakeClock would leave the pending nodes unpublished. The snapshot records the episodes but has no observation of their scheduled delivery.
- evidence: read
- severity: low
- fix: src/store/trial.test.ts
- size: function
- cause: pending episodes are captured without the flush schedule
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
