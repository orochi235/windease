## The drop fixture cannot commit the source wrapper ID it previewed
- where: src/test-utils/drop-outcome.ts:35 (commitDrop)
- scenario: Use the structuralDrop.test.ts split request that previews a wrapped source under w1 via withDropOutcome's sourceWrapperId argument. Passing the same request and registry to commitDrop creates stack-1 instead, or throws if stack-1 already exists. The paired helpers should let a test commit the same wrapper identities it previewed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wrapper ID argument missing from commit helper
- confidence: sure

## A second hand-previewed split reuses the first split's ID at commit
- where: src/test-utils/drop-outcome.ts:26 (planOf)
- scenario: Extend the hand-preview split fixture to commit a second split without an explicit wrapperId while the first split's split-1 group still exists. The production hand preview picks split-2, but commitDrop goes through planOf and tries to register split-1 again. The wrapper ID fallback should follow createIdMaker, as production does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hard-coded generated wrapper ID fallback
- confidence: sure

## The fake clock aborts finite batches queued by a timer
- where: src/test-utils/fake-clock.ts:84 (FakeClock.advance)
- scenario: A timer due at 10 queues 10,001 independent zero-delay callbacks, for example to deliver one completion per item in a large fixture. advance(10) delivers 10,000 and throws with work still pending even though none of those callbacks schedules another timer. The existing large-batch test only queues the same callbacks before advance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: counting finite fan-out as recursive scheduling
- confidence: sure

## Direct affordance dispatch can publish a config change before its placement patches fail
- where: src/test-utils/dispatch-strategy-affordance.ts:15 (dispatchStrategyAffordance)
- scenario: A fixture strategy adjusts track config through the dispatch context's store and returns a paired size patch, using the same config setter as the grid dispatch hook. If one pane is resize-locked, patch validation throws after the config change has already reached listeners, because the helper's transaction starts after the hook. A failed dispatch should leave the config and placements as they were, with no committed config event.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dispatch hook runs before transaction
- confidence: sure

## The packing contract lets a strategy mutate options and contaminate later cases
- where: src/test-utils/pack-contract.ts:106 (describePackContract)
- scenario: A bounded packer normalizes overflowMode in place after reading it. The shared bounded options object is passed directly to the strategy, so the next bounded case starts with the changed option. The helper's equality check only checks the items and misses the mutation that changed the next test's input.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared options passed through unchecked
- confidence: sure

## The oversized-box packing case accepts ordinary boxes that overlap or disappear
- where: src/test-utils/pack-contract.ts:150 (describePackContract)
- scenario: In the fixed-size case for a=100×50, wide=500×40 and b=100×50, a packer can report a or b with a zero-width rect outside the others, or shrink it to avoid a collision. Both unplaced assertions check the same field, and the ordinary boxes are only checked for their right edge. The case should require each input to be present at its requested size, including both ordinary boxes beside the oversized one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ordinary box extents unchecked on oversized-input path
- confidence: sure

## Rollback snapshots miss changes to the version that validates a preview
- where: src/test-utils/store-state.ts:25 (captureStoreState)
- scenario: A rollback regression leaves the version incremented after restoring the nodes, turns and published state. The before/after assertions in trial.test.ts still compare equal, but a preview produced before the trial is now rejected as stale by outcome-preview.ts. The rollback snapshot should include the version that determines whether those existing previews can still be read.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preview validity version omitted from snapshot
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts

<!-- done: 7 findings, files read: 7 -->
