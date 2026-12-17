## Drop fixtures collide with an existing automatically named wrapper

- where: src/test-utils/drop-outcome.ts:21 (planOf)
- scenario: Perform a wrapped split with no explicit wrapper IDs after another split has already created split-1 or stack-1. The helper plans to reuse the occupied ID and fails on a duplicate if it needs to create that wrapper. The controller and hand-preview planner allocate an unused ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hard-coded default wrapper IDs
- confidence: sure

## A custom source wrapper can be previewed but cannot be committed by the paired helper

- where: src/test-utils/drop-outcome.ts:35 (commitDrop)
- scenario: Use the wrapped split request in src/dnd/structuralDrop.test.ts with w1 as the source wrapper. withDropOutcome puts the source under w1, but passing the same request and registry to commitDrop creates stack-1 instead. The commit helper has no argument for the wrapper ID already supplied to the trial helper, so tests cannot compare those two paths using the matching ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source wrapper override exposed only on the trial path
- confidence: sure

## Packing contract misses mutations of the container and options

- where: src/test-utils/pack-contract.ts:104 (describePackContract)
- scenario: A packer temporarily uses container.h as scratch space and leaves it changed, or sorts the supplied ['height', 'width'] array in place after consuming it. The shared pack helper checks only the items and discards the container copy without comparing it. It also passes options directly and never checks them, so these violations of layout input purity can pass the contract.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mutation assertion covers only items
- confidence: sure

## Oversized-box test accepts a placement for an ID outside its input

- where: src/test-utils/pack-contract.ts:150 (describePackContract)
- scenario: In the non-scaling wide-box case, a candidate places a, wide, and b and reports the expected overflow but also places a spurious extra rect outside the bin, for example from stale packing state. Neither repeated check of unplaced checks the placement IDs. The test is meant to check the result for the three supplied boxes, yet it accepts the extra rect if it does not crowd them.
- evidence: read
- severity: low
- fix:
- size: line
- cause: duplicate unplaced assertion in place of a placement partition check
- confidence: sure

## The stable-sort check cannot detect a secondary size sort on equal keys

- where: src/test-utils/pack-contract.ts:435 (describePackContract)
- scenario: A packer given sort: 'width' breaks equal-width ties by descending height instead of preserving input order. The stability test only supplies identical 60-by-60 squares, so the unwanted tie-breaker has no effect. For the ordinary input of a short and a tall box of the same width, it should verify that the short box stays first when supplied first.
- evidence: read
- severity: low
- fix:
- size: function
- cause: equal-key fixtures have identical dimensions
- confidence: sure

## Finite same-time timer batches can trip the runaway guard

- where: src/test-utils/fake-clock.ts:83 (advance)
- scenario: Take the existing large-batch test's 10,001 independent callbacks and queue them at zero delay from one callback due at 10 ms. advance(10) runs 10,000 of the independent callbacks and throws before the last one. The same finite work drains when scheduled before advance, even though in both cases no callback in the batch reschedules itself.
- evidence: read
- severity: low
- fix:
- size: design
- cause: per-timestamp guard counts independent timers as recursive work
- confidence: sure

## Rollback snapshots omit the store version used by drop preview caching

- where: src/test-utils/store-state.ts:24 (captureStoreState)
- scenario: A failing move or trial restores the node records but leaves the store version incremented. Before and after snapshots still compare equal in callers such as src/store.rollback.test.ts, even though DropTrials treats the version change as an invalidation and discards its cached outcome. The state comparison should distinguish those snapshots.
- evidence: read
- severity: low
- fix:
- size: line
- cause: snapshot omits the store version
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
