## The drop fixture chooses a split ID that may already be in use
- where: src/test-utils/drop-outcome.ts:26 (planOf)
- scenario: Create one split using the default wrapper ID, then use the fixture to preview or commit another split with no explicit wrapper ID. The second plan requests the occupied split-1 and the operation fails. The drag planner's default ID maker skips occupied IDs.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: constant default wrapper ID
- confidence: sure

## Fixture affordance dispatch throws on a size hold that the host permits
- where: src/test-utils/dispatch-strategy-affordance.ts:40 (dispatchStrategyAffordance)
- scenario: Drive a redistribute seam beside a resize-locked pane through the fixture with a real Store. When the strategy proposes holding that pane at its rendered size while redistributing the other panes, the helper validates the hold as an ordinary resize and throws LockedError. ContainerHost allows the hold and applies the unlocked panes' changes.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: function
- cause: placement preflight omits rendered-size lock exception
- confidence: sure

## The packing contract misses mutations of container geometry and options
- where: src/test-utils/pack-contract.ts:105 (describePackContract)
- scenario: Run the suite against a packer that computes the correct layout, then overwrites the passed viewport width or deletes the passed gap option before returning. The suite checks only the item fixture after the call, so these writes can pass even though strategies must be pure and callers reuse viewport and options objects.
- evidence: read
- severity: low
- fix:
- size: function
- cause: purity assertion covers only items
- confidence: sure

## Drop trials accept a source-wrapper ID that the commit helper cannot reproduce
- where: src/test-utils/drop-outcome.ts:36 (commitDrop)
- scenario: In the wrapped split fixture from src/dnd/structuralDrop.test.ts, trial the request with source wrapper w1. Committing the same request with commitDrop creates stack-1 instead. The commit helper has no parameter to carry the ID the trial used, so comparing the trial tree to the committed tree gives different node IDs and parent references.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source-wrapper argument only exposed on trial path
- confidence: sure

## The fake clock mistakes a finite batch scheduled by a timer for a runaway
- where: src/test-utils/fake-clock.ts:83 (FakeClock.advance)
- scenario: Move the existing test's batch of 10,001 independent callbacks into a timer that schedules them all with zero delay, then advance through that timer. The callbacks are all due within the window, but the clock throws before the last one. The same batch queued just before advance completes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cumulative same-time count conflates fan-out with recursive scheduling
- confidence: sure

## Store snapshots omit the stack's initial-population state
- where: src/test-utils/store-state.ts:24 (captureStoreState)
- scenario: Capture a stack configured with show: 'dropped' and a declared active tab immediately after registration, then again after the initial population microtask. The captures compare equal if no records changed, yet registering another child at those two points gives different active-tab behavior. The rollback comparison therefore cannot catch an operation that closes that population window and fails to restore it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stack population window excluded from snapshot
- confidence: sure

## The rotation contract accepts placements above the viewport
- where: src/test-utils/pack-contract.ts:317 (describePackContract)
- scenario: A packer subtracts 100 pixels from every y coordinate only in unbounded rotate mode. The rotated contract still sees the same shapes, pairwise gaps, horizontal bounds, channels and deterministic output. Its bounded rotation check uses a different mode, so the suite can pass an implementation that packs the first row above the origin whenever rotation is enabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rotated geometry checks omit top bound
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
