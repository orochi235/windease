## The fixture dispatcher throws on a stale proposal that the live host discards
- where: src/test-utils/dispatch-strategy-affordance.ts:23 (dispatchStrategyAffordance)
- scenario: A strategy proposes a resize for a pane that has already left the fixture parent and is now resize-locked in its new parent. The helper validates the patch and throws before it reaches its membership filter, while the live placement pipeline skips the foreign pane before checking resize permission and can still apply proposals for remaining children.
- evidence: read
- severity: low
- fix:
- size: line
- cause: validation precedes membership filtering
- confidence: sure

## The packing contract can pass a sorter that rewrites the input items
- where: src/test-utils/pack-contract.ts:392 (describePackContract)
- scenario: Change a sorted packer to round each item's preferred width in place after building its result. The fixture checks only the IDs after the call, so it passes despite the strategy mutating its caller's sizing data. The other sorted cases supply fresh clones, preventing the mutation from showing up on a later call.
- evidence: read
- severity: low
- fix:
- size: line
- cause: input purity assertion compares IDs only
- confidence: sure

## A float transfer uses stale source measurements changed by transaction.begin
- where: src/tear.ts:337 (floatNode)
- scenario: Use the measurement-seeded release hook exercised in src/tear.test.ts, with a content-sized resident in the source and no persisted source state. A floatNode transaction.begin listener changes that resident's natural width from 60 to 200 using ContainerHost.setNaturalSize. No Node reference changes, so the float reuses the old release plan and persists 60. Docking through prepareDock reseeds this same source at the transaction boundary and preserves 200.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release reuse compares source nodes without comparing their projected layout inputs
- confidence: sure

## A sized float saves the old preferred size after a releasing listener replaces it
- where: src/tear.ts:390 (floatNode)
- scenario: A tab has preferred size 120 by 80. During its releasing transition, a listener changes the preferred size to 180 by 90. The tab tears at 300 by 200. With no placement-size or destination change, the old plan writes a record for the 120 by 80 hint, then skips writing 300 by 200 because the hint changed. The resulting float has inactive size metadata claiming it wrote a size that it never applied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement record and preferred-size write use different arrival checks
- confidence: sure

## A late float planning failure leaves the tab moved without floating metadata
- where: src/tear.ts:400 (floatNode)
- scenario: A custom float hook chooses a position from destination state and throws when its state says there is no free slot. The preflight succeeds. A transit releasing listener changes the destination's state to full. The move rewires both parent links before the float hook runs again, then the catch traces the error and returns. The tab has left the stack and arrived without the position that floatNode promised.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: design
- cause: fallible arrival revalidation happens after the structural move
- confidence: sure

## Dock restores a size from a record that a releasing listener removed
- where: src/tear.ts:1004 (prepareDock)
- scenario: Float a pane at 300 by 200 with a saved 120 by 80 preferred size and a former fixed width of 100. On the dock's releasing event, a listener clears its sizeRecord to keep the floating extent and leaves the live size unset. The dock preserves the listener's record change in the deletion loop but still restores both saved sizes from the obsolete record.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restore is independent of live float-record ownership
- confidence: sure

## Float placement and state can come from two incompatible hook results
- where: src/tear.ts:421 (floatNode)
- scenario: A custom float hook returns a placement slot key and stores the slot's coordinates under the same key in its next state, like the slot-based strategy in src/tear.test.ts. A placementChanged listener advances the destination's slot allocator when the first result lands. floatNode reruns the hook and takes only the new state, so the child's old key points to no coordinates in the new state and its layout disappears.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: state-only replan drops its paired placement
- confidence: sure

## Concurrent tests capture each other's traces
- where: src/test-utils/capture-trace.ts:59 (captureTrace)
- scenario: Two Vitest concurrent tests each call captureTrace('store') and yield before tracing. When the first resumes while the second capture is active, its line goes to the second test's buffer. Depending on the schedule, one test sees an empty trace and the other sees entries from another test. Concurrent Vitest tests require registering their completion hook through the test context as well.
- evidence: read
- severity: low
- fix:
- size: design
- cause: test ownership is represented by one module-wide stack
- confidence: likely

## Wrapping a float can select an unmeasured host over one with usable geometry
- where: src/tear.ts:131 (floatContext)
- scenario: Mount a host with a viewport for the slot-based strategy in src/tear.test.ts, then construct a second host for the same container and registry before giving it a viewport. Stack onto the floating pane during that interval. The new host wins even though its viewport is null. The release-and-place fallback cannot locate the pane, so the wrapper inherits its old slot key and the original slot is released without being transferred.
- evidence: read
- severity: low
- fix:
- size: function
- cause: host selection stops at the first matching strategy regardless of viewport
- confidence: sure

## A sized float drops a size patch returned by its strategy
- where: src/tear.ts:550 (evaluateFloatPlacement)
- scenario: A typed float hook lists size among its keys and uses the requested input size to compute a constrained fixed size, returning it alongside x and y. Calling floatNode with a 300 by 200 tear size discards the hook's fixed size and applies the unadjusted preferred size. Calling the same hook through an unsized float applies the returned patch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited-size clearing overwrites strategy output
- confidence: sure

## Atomic fixture writes can resize a replacement pane that never supplied geometry
- where: src/test-utils/dispatch-strategy-affordance.ts:26 (dispatchStrategyAffordance)
- scenario: Extend the atomic reorder fixture in src/test-utils/dispatch-strategy-affordance.test.ts so its reorder listener unregisters the left pane and registers a new pane with the same ID under the same parent. The helper forces the old pane's size patch onto the new pane because the ID and parent still match. The live host checks lifecycle identity and leaves the replacement untouched.
- evidence: read
- severity: low
- fix:
- size: function
- cause: write guard checks parent identity without pane identity
- confidence: sure

## A wrap can resurrect floating state that a registration listener reset
- where: src/tear.ts:843 (prepareFloatWrap)
- scenario: Float panes into a floatingStrategy parent to create persisted positions, then stack onto one. In the new wrapper's node.registered listener, call setContainerState(parentId, undefined) to reset the parent to its initial state. The fallback passes seeded to the replace hook, but seeded is the persisted state from before the reset. The hook relabels the old slot and writes back the discarded positions of unrelated windows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an undefined reset reuses the pre-reset persisted value as the seed
- confidence: sure

## FakeClock reports a runaway for a finite batch queued by one timer
- where: src/test-utils/fake-clock.ts:83 (FakeClock.advance)
- scenario: Take the 10,001 independent callbacks in the fake-clock test for a large due batch and schedule them with delay 0 inside one timer, as a deferred batch would. No callback in the batch schedules another timer. advance throws on the last callback and leaves it pending, although the clock contract says every timer due in the window fires.
- evidence: read
- severity: low
- fix:
- size: design
- cause: guard counts newly queued siblings as recursive feedback
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 13 findings, files read: 5 -->
