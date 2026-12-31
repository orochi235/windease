## A refused fixture affordance can still commit its configuration change

- where: src/test-utils/dispatch-strategy-affordance.ts:59 (dispatch)
- scenario: Use the real-store fixture with a strategy hook that updates the parent's gap and proposes a new size for a resize-locked pane omitted from the affordance's optional affects list. The placement validator returns PLACEMENTS_REFUSED, but the helper discards that result and commits the gap change. ContainerHost rolls back the hook's writes when placement application returns that refusal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ignored placement refusal sentinel
- confidence: sure

## Recorded strategy changes lose the previous container record

- where: src/test-utils/record-events.ts:35 (recordEvents)
- scenario: Record container.strategyChanged on a grid container, then call store.setStrategy to install strip. beforeStrategyChange can read the former grid node from the event delivered to a listener, but returns undefined for the recorder's payload. The helper copies the payload and transfers the other event contexts, while carryEventContext omits the strategy origin.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: line
- cause: missing strategy origin in the event context copy
- confidence: sure

## A stopped recorder retained for its log also retains the store

- where: src/test-utils/record-events.ts:43 (recordEvents)
- scenario: Create a recorder for node.kindChanged on a fixture store, then stop it and retain the recorder for later assertions while dropping the fixture. Even if the log is empty, the exposed stop function still holds the emitter through the unsubscribe closure, and the emitter holds the store core and nodes. Teardown can release that reference while keeping the log readable and stop idempotent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: retained unsubscribe closure after teardown
- confidence: sure

## Packing contract skips pocket channel validation when rotation is enabled

- where: src/test-utils/pack-contract.ts:94 (expectPackLayout)
- scenario: The bounded rotation test supplies both rotate and pocket. A packer can return the same valid geometry and rotation flags but report pocket: 2 for pocketed boxes only in that combined mode. The shared assertion passes because rotation bypasses the pocket check, even though pocketed placements are required to carry pocket: 1.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutually exclusive channel checks for compatible options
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

<!-- done: 4 findings, files read: 9 -->
