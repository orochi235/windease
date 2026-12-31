## Refused fixture placements can still commit the hook's config changes
- where: src/test-utils/dispatch-strategy-affordance.ts:59 (dispatch)
- scenario: In the real-store seam fixture, have the hook change the parent's gap and return a size patch for a pane that has moved to another container. applyPlacements returns PLACEMENTS_REFUSED, but the helper ignores it and commits the gap change and its event. ContainerHost throws the sentinel inside the mutation and rolls the hook's write back.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ignored placement refusal sentinel
- confidence: sure

## The pack contract rejects valid shapes when its size source differs from the strategy's
- where: src/test-utils/pack-contract.ts:102 (expectPackLayout)
- scenario: Use the existing justified test's pane with aspect 2, a 30×10 measurement, and a 10×10 preferred size in a scaling contract case. Justified correctly places a 100×50 rect at row height 50, but the shared checker expects aspect 3 from the measurement. The same lookup also picks a zero-axis measurement over a usable preferred size, although the packers fall back to the preferred size when either measured axis is zero.
- evidence: read
- severity: low
- fix:
- size: function
- cause: size oracle skips aspect precedence and measurement validation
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
