## Move observers see a floated pane before its tear size is installed
- where: src/tear.ts:326 (floatNode)
- scenario: Tear a tab with preferredSize 100×80 and tear size 400×300 into a desktop. A synchronous node.moved subscriber that lays out the desktop sees the new position and size record but the old preferredSize. tearSizeOf ignores the record because its wrote size does not match the hint, so the first announced layout measures the pane at 100×80. The size assignment needs to land with the position before the move notification.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: hint written after move notification
- confidence: sure

## A wrapper can throw after insertion when a float hook returns a reserved placement key
- where: src/tear.ts:560 (prepareFloatWrap)
- scenario: A custom floating strategy lists pinned in float.keys. Wrap a pinned child under a mounted host using that strategy. prepareFloatWrap builds a cleanup patch containing pinned without validating it, and the wrapper operation inserts the new container before applyMetadata passes that patch to patchPlacement. The reserved-pin check throws even with force, leaving the transaction partly applied. Reject the cleanup before inserting the wrapper.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: unvalidated wrap cleanup patch
- confidence: likely

## The direct affordance helper can partially apply an atomic proposal
- where: src/test-utils/dispatch-strategy-affordance.ts:15 (dispatchStrategyAffordance)
- scenario: Drive a custom seam whose dispatch returns size proposals for two children with APPLY_ATOMIC_PLACEMENT, and have a transaction.begin listener lock the second child on resize. The helper patches the first child and then throws on the second child's size patch. The earlier write survives the failed transaction and leaves the fixture with only part of the proposed geometry. Validate the batch before the atomic callback starts mutating.
- evidence: read
- severity: low
- fix: src/test-utils/dispatch-strategy-affordance.ts
- size: function
- cause: sequential validation during the write loop
- confidence: sure

## Concurrent tests collect each other's traces
- where: src/test-utils/capture-trace.ts:35 (refreshCapture)
- scenario: Two Vitest concurrent tests capture store traces, and the first awaits a deferred store operation while the second starts its capture. If the first operation traces while the second capture is active, the line appears in the second test's collector and the first test misses it. Awaiting the first test's completion only restores the stack; it cannot correct the attribution.
- evidence: read
- severity: low
- fix: src/test-utils/capture-trace.ts
- size: design
- cause: process-wide stack for test-local captures
- confidence: sure

## The packing contract can accept a packer that drops every box under sort
- where: src/test-utils/pack-contract.ts:395 (describePackContract)
- scenario: A packer returns empty placements for a sorted list of sized items while still implementing the tested order for three- and four-item sorting fixtures and the mixed list containing an unsized item. The size loop and gap check for the ordinary 40-box sorted fixture pass on the empty map, and the determinism test also accepts it. This fixture should require every sized box to be placed before testing its size and spacing.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: line
- cause: shape checks over returned placements only
- confidence: sure

## The packing contract forces rotation on packers that only support sorting
- where: src/test-utils/pack-contract.ts:288 (describePackContract)
- scenario: Pass a packer that supports sort and preserves dimensions, but does not implement rotate. With rearranges true the suite requires rotation channels and expects an oversized box to fit after turning. Setting rearranges false also skips its supported sort coverage. Sort and rotation capabilities need independent switches.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: design
- cause: shared capability flag for unrelated features
- confidence: sure

## Replanning a floating slot can throw after its wrapper has already been inserted
- where: src/tear.ts:529 (prepareFloatWrap)
- scenario: Use a custom float.replace hook that requires its strategy's state shape, as a custom float.release hook does in src/tear.test.ts. A synchronous node.registered listener for the wrapper can replace the parent's state with an incompatible value via setContainerState. The first replace succeeds during preparation, then replaceSlot runs it on the new state and throws with a wrapper already in the tree. A stale-plan failure needs to be handled without leaving a partly built group.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: fallible hook rerun after registration
- confidence: sure

## Fallback float-slot replacement discards placement returned by the strategy
- where: src/tear.ts:509 (prepareFloatWrap)
- scenario: A hosted custom float hook stores an x coordinate in placement and a y coordinate in state, with release but without replace. Layout clamps x to the current viewport. Wrap a pane whose stored x is 500 while the clamped position is 300. The fallback calls place at x=300 to preserve the on-screen slot, takes its state and drops its placement patch, leaving the wrapper with x=500 copied from the pane. When the viewport widens the wrapper jumps to 500 instead of retaining the position supplied to place.
- evidence: read
- severity: low
- fix: src/store/wrap.ts
- size: function
- cause: fallback keeps only half of the float result
- confidence: sure

## Dock can persist a stale source-state seed after a sibling changes
- where: src/tear.ts:671 (prepareDock)
- scenario: Use a source strategy with no persisted state whose initialState seeds positions from each child's placement, and whose release removes the departing child. A dockNode transaction.begin listener patches a surviving sibling's position. The source parent record and the departing child's record keep their identities, so recheck retains the release computed before that sibling changed. The dock persists the old position in source state, overwriting what a fresh layout would seed from the sibling's new placement.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: release seed cache ignores sibling records
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 9 findings, files read: 5 -->
