## Conflicting wrapper overrides produce an impossible split plan
- where: src/test-utils/drop-outcome.ts:26 (planOf)
- scenario: In the wrapped-source split fixture in src/dnd/structuralDrop.test.ts, pass the same free ID as both split.wrapperId and sourceWrapperId. planDrop sees the conflict and requests another split ID with the source ID reserved, but the fixed split maker returns that same ID again. The plan names both new containers identically, so withDropOutcome and commitDrop fail at the store instead of resolving the reservation to distinct IDs or rejecting it during planning.
- evidence: read
- severity: low
- fix: src/dnd/hand-preview.ts
- size: function
- cause: fixed ID makers ignore the reserved ID
- confidence: sure

## The affordance helper requires a full Store even for its placement-spy path
- where: src/test-utils/dispatch-strategy-affordance.ts:17 (dispatchStrategyAffordance)
- scenario: Pass the patchPlacement spy used in src/layout/strip.share.test.ts directly to the helper. Its runtime spy path handles the object, but the signature requires a Store with private state, so the existing fixture has to cast the spy as never. The helper should accept the minimal writer for its spy path while keeping a full Store for real dispatch.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the signature excludes the supported spy
- confidence: sure

## Recorded reorder payloads lose their previous order
- where: src/test-utils/record-events.ts:32 (recordEvents)
- scenario: Record node.reordered after reordering two children, then call previousOrderOfReorder on the recorded payload. It returns undefined because src/store/events.ts keys that context by the original payload object. The existing assertion in src/store.changes.test.ts can read the previous order with a raw listener, but gives a different result if it uses this recorder to assert after the mutation.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: function
- cause: cloning breaks identity-keyed event context
- confidence: sure

## A reused size object rewrites the recorded placement event
- where: src/test-utils/record-events.ts:36 (recordEvents)
- scenario: Call patchPlacement with a local size object holding w: 100, then replace the placement with a fresh size before reusing the original object in a later fixture step and setting its w to 200. The first entry’s changes.size.to now reports 200 although the event reported 100. The recorder copies the change entry while retaining the nested value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shallow copy of change values
- confidence: sure

## A captured store state can change when a retired placement value is reused
- where: src/test-utils/store-state.ts:12 (plainNode)
- scenario: Set a pane’s size using a local object with w: 100 and capture the store. Replace the size with a fresh object, then reuse the original object and set its w to 200. The old capture now reports 200 in both its truth and published records even though it was taken at 100. A state capture used for before-and-after comparison should retain the captured size.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapshot shares nested node values
- confidence: sure

## Bounded rotation checks can pass when rejected boxes disappear
- where: src/test-utils/pack-contract.ts:414 (describePackContract)
- scenario: A packer places the same boxes in the bounded pallet and van fixtures with rotate on as it does today, but drops the unplaced list when the rotated bin is full. The rotation checks still pass because they inspect placed geometry, placement count, and channels, and the only rotated fixture that checks unplaced expects it absent. The partition assertion uses rotation off, so this contract misses a regression that makes rejected boxes disappear from an overflow tray.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounded partition checks omit rotated results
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

<!-- done: 6 findings, files read: 8 -->
