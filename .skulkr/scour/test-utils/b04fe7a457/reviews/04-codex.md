## Drop fixtures reuse occupied wrapper IDs
- where: src/test-utils/drop-outcome.ts:24 (planOf)
- scenario: Commit one split without an explicit wrapper ID, then commit another split that needs a new wrapper in the same store. The helper requests split-1 again, so the second drop can throw on an existing ID. The engine and the hand-preview path skip occupied IDs. The same collision occurs with stack-1 when a split wraps its source under drop.wrap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hard-coded default wrapper IDs
- confidence: sure

## Split preview and commit helpers disagree on the source wrapper ID
- where: src/test-utils/drop-outcome.ts:42 (commitDrop)
- scenario: Use withDropOutcome with a custom sourceWrapperId for a split into a parent with drop.wrap enabled, then pass the resulting preview to commitDrop. The trial tree contains the supplied wrapper ID, but the commit replans with stack-1. A test comparing preview and commit cannot exercise the same ID through both helpers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source wrapper override missing from commit path
- confidence: sure

## Direct affordance dispatch writes under a parent's arrange lock
- where: src/test-utils/dispatch-strategy-affordance.ts:37 (dispatchStrategyAffordance)
- scenario: Drive a strip seam using fixture geometry after setting the parent container's arrange lock. The helper applies the child size proposals because it checks the source move lock and individual placement patches only. ContainerHost refuses the same gesture under the parent's arrange lock, so a direct test can observe a resize the host cannot perform.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing parent arrange permission check
- confidence: sure

## Concurrent tests send trace lines to whichever capture started last
- where: src/test-utils/capture-trace.ts:33 (refreshCapture)
- scenario: Two Vitest concurrent tests each capture layout traces around an awaited operation. The first test resumes while the second capture is active and emits a line. The second test receives the line and the first misses it, so either test's assertions can depend on scheduling.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: module-global capture ownership across asynchronous tests
- confidence: sure

## Nested clock advances can leave a timer pending at the current time
- where: src/test-utils/fake-clock.ts:70 (advance)
- scenario: In advance(15), a callback due at 10 calls advance(20) and then schedules a zero-delay timer. The nested advance leaves now() at 30. The outer advance returns with now() still at 30 and the timer due at 30 still pending. A further advance(0) is required to drain work already due at the time the clock reached.
- evidence: read
- severity: low
- fix:
- size: line
- cause: outer scan keeps its original deadline after time moves past it
- confidence: sure

## Packing contract misses mutations to geometry and options
- where: src/test-utils/pack-contract.ts:104 (describePackContract)
- scenario: A packer computes correct placements but writes a normalized gap into its options argument or changes the supplied container dimensions after computing its result. The harness checks only item equality, so it can pass the impure strategy. A write to the bounded options object can also change later cases because those cases share that object.
- evidence: read
- severity: low
- fix:
- size: function
- cause: input mutation assertion covers items only
- confidence: sure

## Rotation contract accepts boxes placed above the container
- where: src/test-utils/pack-contract.ts:317 (describePackContract)
- scenario: A rotation implementation shifts the whole rotated layout for the assorted boxes up by 8 pixels while preserving shapes, horizontal bounds, channels and pairwise gaps. Every rotation assertion on that input still passes because none checks the top edge. A pack result can therefore clip its first row while passing the rotation contract.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rotated placements only checked against horizontal edges
- confidence: sure

## Rollback snapshots miss the stack's initial registration window
- where: src/test-utils/store-state.ts:22 (captureStoreState)
- scenario: Snapshot a show-dropped stack with a declared active tab before its initial registration microtask, then snapshot it again once that microtask runs. The snapshots compare equal, although registering another tab in the first state preserves the active tab and registering it in the second state selects the arrival. A rollback that accidentally closes the stack's registration window is invisible to this comparison.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted populating membership
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts

<!-- done: 8 findings, files read: 7 -->
