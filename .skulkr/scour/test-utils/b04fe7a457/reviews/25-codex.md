## The packing contract accepts lost pocket markers when rotation is enabled
- where: src/test-utils/pack-contract.ts:94 (expectPackLayout)
- scenario: The bounded rotation comparison passes both rotate and pocket to shelf, column, and skyline. If the pocket pass drops the pocket marker from an item it placed in the pocket, its rect, rotation channel, and placement count can all still match. The rotation branch skips the only pocket-channel check, so the combined-options contract passes despite losing the marker a host uses to identify pocketed items.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutually exclusive checks for independent channels
- confidence: sure

## The event recorder snapshots reused values at delivery instead of emission
- where: src/test-utils/record-events.ts:32 (recordEvents)
- scenario: Wrap the size-reuse case from src/test-utils/record-events.test.ts in one store.transact. Patch a pane with a shared size of 100, patch it again with a fresh size of 50, then change the now-detached shared object's width to 200 before returning. The first event's to value and second event's from value are recorded as 200 because StoreEmitter invokes its taps after commit. Both should preserve the 100 that the patches reported, while the recorder should still discard events from rolled-back operations.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: design
- cause: snapshotting deferred until delivery
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/copy-plain.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/test-utils/strip-rows.ts
<!-- done: 2 findings, files read: 9 -->
