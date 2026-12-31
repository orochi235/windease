## Direct affordance dispatch commits hook writes when its placement batch is refused

- where: src/test-utils/dispatch-strategy-affordance.ts:59 (dispatch)
- scenario: A fixture strategy updates its parent's gap and proposes a new width for a resize-locked child that was outside the affordance's affects list → applyPlacements returns PLACEMENTS_REFUSED, but the helper commits the gap update. ContainerHost rejects the same batch and rolls back the hook's gap update with it.
- evidence: read
- severity: medium
- fix: src/test-utils/dispatch-strategy-affordance.test.ts
- size: function
- cause: ignored placement refusal result
- confidence: sure

## Plain copies retain live Map keys and split references to the same object

- where: src/test-utils/copy-plain.ts:17 (copyPlain)
- scenario: Store metadata contains a Map keyed by a plain pane descriptor, with the same descriptor also used as a value → a store-state capture copies the value but retains the original key. Editing the descriptor later rewrites the captured key, and the value can no longer be used to look up its own entry. The snapshot should preserve the shared identity within the copy without retaining the original plain object. src/history.test.ts exercises plain-object Map keys as in-memory state.
- evidence: read
- severity: low
- fix: src/test-utils/store-state.test.ts
- size: line
- cause: map keys bypass the copy memo
- confidence: sure

## Packing contract accepts missing pocket markers when rotation is enabled

- where: src/test-utils/pack-contract.ts:94 (expectPackLayout)
- scenario: The bounded rotation comparison runs with pocket size 50×61. If a packer strips every pocket marker after placing the small boxes but retains their rotation channels, the rotated case still passes because it checks only channel count and rotation. Even the upright branch accepts a missing marker map or a partial set of markers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: checks channel shape without requiring pocket membership
- confidence: sure

## Store snapshots miss the turn generation that controls reentrant frames

- where: src/test-utils/store-state.ts:56 (captureStoreState)
- scenario: A turn.frame listener starts a nested tick and rolls it back, as in src/turn.store.test.ts. If rollback restores the turn records but leaks the nested tick's generation, captures immediately before and after the failed operation still compare equal. The enclosing tick then sees a different generation and skips the remaining panes.
- evidence: read
- severity: low
- fix: src/test-utils/store-state.test.ts
- size: line
- cause: the snapshot omits turnTickGeneration
- confidence: sure

## planOf returns a drop plan for sources the controller refuses to plan

- where: src/test-utils/drop-outcome.ts:29 (planOf)
- scenario: Call planOf for a registered pane with lock.move and an ordinary insert request into a visible container → planDrop returns an insert plan. The controller's plannedDrop first checks siteFor, which refuses the source before any plan is made. The helper can therefore return a plan in a test that expects the controller's planning decision.
- evidence: read
- severity: low
- fix: src/test-utils/drop-outcome.test.ts
- size: function
- cause: planning bypasses the controller's site preflight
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

<!-- done: 5 findings, files read: 9 -->
