## A same-parent float writes to a pane after a reorder listener moves it away
- where: src/tear.ts:328 (floatNode)
- scenario: Float a pane within its current floating container when it is not last. A synchronous node.reordered listener moves that pane into a stack. Same-parent moveNode runs the float callback after reporting the reorder. The old strategy is still installed, so the callback sets floating on the departed pane and records a position for its ID in the old parent's state. The callback should confirm the original pane still belongs to the intended parent before writing either.
- evidence: read
- severity: medium
- size: function
- cause: callback checks destination installation but not arriving membership
- confidence: sure

## Float placement ignores configuration and size edits made during transit
- where: src/tear.ts:331 (floatNode)
- scenario: A Desktop tear supplies a temporary size while a node.transitioned releasing listener writes a new placement.size. If destination state remains the same, the pre-transit patch clears the new fixed size and docking later restores the older one. The same stale plan misplaces a tear into a paged desktop if a releasing listener changes the height of its top page bar without changing strategy state. The tear should save the fixed size it actually replaces and compute the point using the current bar height.
- evidence: read
- severity: medium
- size: function
- cause: placement plan only refreshes on destination state changes
- confidence: sure

## Docking clears an explicit arrival position
- where: src/tear.ts:850 (prepareDock)
- scenario: Dock a desktop pane into a stack and have a claiming observer set fresh placement.x and placement.y for use by the application in the destination. The precomputed removal patch erases those values along with the desktop keys. The cleanup should clear the carried old position and preserve a position written during arrival, as it already preserves a newly written size.
- evidence: read
- severity: low
- size: function
- cause: cleanup unconditionally deletes the planned keys
- confidence: sure

## A paged float wrapper can be accepted using a different size from the one it receives
- where: src/tear.ts:568 (floatWrapProjection)
- scenario: Wrap a never-torn content-sized child in pageStrategy(floatingStrategy()), with a natural size and no explicit floating keys. Page forwards replace but does not expose the inner floats predicate. The hover projection omits the measured size, while the successful replace in prepareFloatWrap gives it to the wrapper. A parent policy that bounds preferred size can approve a wrapper it would refuse at the size actually committed.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: projection relies on a predicate the wrapper does not forward
- confidence: sure

## A strategy with a registered empty identifier is skipped when looking for a floating ancestor
- where: src/tear.ts:157 (floatAncestor)
- scenario: Register desktop in a strategy map under the empty string and give a stack's parent that strategy ID. The host can resolve the strategy, but tearing a tab skips this parent and uses the next floating ancestor or finds none. The traversal should look up every defined strategy ID.
- evidence: read
- severity: low
- size: line
- cause: truthiness check on a registry key
- confidence: sure

## Concurrent tests steal each other's trace capture
- where: src/test-utils/capture-trace.ts:59 (captureTrace)
- scenario: Two Vitest concurrent async tests use captureTrace and await store work. After the second capture starts, a trace from the first test is either recorded in the second test's lines or filtered out by the second test's categories. Automatic cleanup does not isolate the active captures. Each test needs its own routing or an explicit rejection of overlapping captures from different tests.
- evidence: read
- severity: low
- size: design
- cause: one module-global stack for all test executions
- confidence: sure

## A later resize patch can throw after an earlier patch has committed
- where: src/test-utils/dispatch-strategy-affordance.ts:17 (dispatchStrategyAffordance)
- scenario: Drive a strip seam that proposes fixed sizes for both neighboring panes. A synchronous node.placementChanged observer locks resize on the second pane when the first pane changes. Both initial validations passed, but patchPlacement rechecks the lock on the second write and throws, leaving only the first pane resized. A multi-pane fixture gesture should settle the admitted writes together, as ContainerHost does.
- evidence: read
- severity: low
- size: function
- cause: the write loop rechecks permissions after notifying observers
- confidence: sure

## The packing contract shares mutable bin and options fixtures between calls
- where: src/test-utils/pack-contract.ts:105 (describePackContract)
- scenario: Run the contract against a packer that modifies the bin dimensions or fills in option defaults in place. The helper clones items, then hands out the original container and options. A mutation can change both a later test's inputs and the width used by the current test to check its result. The helper should isolate fixture inputs and compare the output against the originally requested limits.
- evidence: read
- severity: low
- size: line
- cause: only the items are cloned
- confidence: sure

## The rotation contract accepts arbitrary angles for upright boxes
- where: src/test-utils/pack-contract.ts:301 (describePackContract)
- scenario: A packer emits rotation 180 for ordinary upright nonsquare boxes while retaining 0 for squares and 90 for quarter turns. The shape assertion treats every value other than 90 as upright and the map-size assertion only counts channel entries. The suite accepts the malformed metadata even though the strategy contract permits 0 or 90.
- evidence: read
- severity: low
- size: line
- cause: upright branch never checks the actual channel value
- confidence: sure

## Wrapping a floating pane can resurrect positions after a state reset
- where: src/tear.ts:683 (prepareFloatWrap)
- scenario: Float two panes in floatingStrategy and stack one onto a wrapper. A node.registered listener clears the floating parent's strategy state when the wrapper is registered, intentionally resetting the positions. The installation is unchanged, so replaceSlot replans, but last is undefined and seeded is the old persisted state. The resulting state puts the other pane back at its pre-reset position. The replacement should derive its baseline from the reset state.
- evidence: read
- severity: medium
- size: function
- cause: undefined live state falls back to the old persisted state
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 5 -->
