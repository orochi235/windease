## A resize lock added during direct dispatch makes a valid size hold fail
- where: src/test-utils/dispatch-strategy-affordance.ts:36 (dispatch)
- scenario: Start with the direct seam fixture's right pane rendering at its natural 100 px width with no fixed size and both panes unlocked. In the dispatch hook, lock the right pane against resize and return a 100 px hold for it plus a 120 px write for the left pane. The helper skips computing geometry before the hook and then rejects both patches because it cannot verify the right pane's hold. ContainerHost already has the pre-dispatch geometry and can apply the pair without resizing the locked pane.
- evidence: read
- severity: low
- size: function
- cause: rendered geometry gated on pre-hook lock state
- confidence: sure

## The bounded rotation contract accepts silently dropped boxes
- where: src/test-utils/pack-contract.ts:438 (describePackContract)
- scenario: A packer returns valid placements and rotation channels for a tight rotated bin such as the pallet fixture, but omits the IDs that did not fit. The comparison only checks how many placements survived and their channels. The ID-partition test runs without rotation, so this regression passes even though each omitted box must appear in `unplaced`.
- evidence: read
- severity: low
- size: function
- cause: ID partition checked only on the upright path
- confidence: sure

## Recorded resize events retain mutable source arrays
- where: src/test-utils/record-events.ts:32 (recordEvents)
- scenario: In a fixture emitting a seam resize, pass a mutable `NodeId[]` as `resized` and clear that local array after emission to reuse it for the next gesture. The previously recorded event now reports no resized panes. The recorder should retain the resize IDs present at delivery, just as it retains a copy of cascade IDs.
- evidence: read
- severity: low
- size: line
- cause: shallow payload copy leaves resize arrays aliased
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

<!-- done: 3 findings, files read: 8 -->
