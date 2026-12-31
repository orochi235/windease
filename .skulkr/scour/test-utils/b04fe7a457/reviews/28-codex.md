## A refused resize can still commit the hook's config change
- where: src/test-utils/dispatch-strategy-affordance.ts:59 (dispatch)
- scenario: In the real-store seam fixture, a hook updates the parent's gap and proposes a new width for a resize-locked pane, with no affects list. The placement helper refuses the resize, but the fixture commits the gap and emits its config event. ContainerHost rolls back the hook's writes when the placement helper refuses.
- evidence: read
- severity: medium
- size: function
- cause: placement refusal return value discarded
- confidence: sure

## Recorded strategy changes lose their previous node
- where: src/test-utils/record-events.ts:35 (recordEvents)
- scenario: Record container.strategyChanged and call store.setStrategy on a configured container. beforeStrategyChange returns the old node for the original event but undefined for the recorder's payload. Assertions made after the mutation cannot inspect the old strategy and config through the same accessor.
- evidence: read
- severity: medium
- fix: src/store/events.ts
- size: line
- cause: strategy origin missing from copied event contexts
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
