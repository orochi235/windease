## Overlapping tests send each other's trace lines to the newest capture
- where: src/test-utils/capture-trace.ts:36 (refreshCapture)
- scenario: Two Vitest concurrent tests start captures for the same category and await separate async work. When the first test resumes while the second capture is active, its trace goes into the second test's lines and is missing from its own. Each test should see the traces from its own work.
- evidence: read
- severity: low
- size: design
- cause: process-global last-capture routing
- confidence: sure

## A two-pane test dispatch publishes a half-applied seam
- where: src/test-utils/dispatch-strategy-affordance.ts:48 (dispatchStrategyAffordance)
- scenario: Use the helper's real-Store seam fixture with proposals changing the left width from 100 to 120 and right from 100 to 80. A listener for the left placement change reads the right width as 100 and can move that pane away before the second write, causing it to be skipped. It should see both committed sizes, as it would through ContainerHost.applyPlacements.
- evidence: read
- severity: medium
- size: function
- cause: multi-pane dispatch only opens a transaction for symbol-marked proposals
- confidence: sure

## The fake clock rejects a finite batch queued from a timer callback
- where: src/test-utils/fake-clock.ts:83 (advance)
- scenario: Schedule a timer for 10 ms whose callback queues 10,001 independent zero-delay callbacks, and advance to 10 ms. The final callback is left pending and advance throws a runaway error, even though no callback in the batch creates another timer. The same independent batch queued before advance drains successfully.
- evidence: read
- severity: low
- size: design
- cause: guard counts breadth as runaway rescheduling
- confidence: sure

## The rotated oversize contract can pass after losing an ordinary box
- where: src/test-utils/pack-contract.ts:334 (describePackContract)
- scenario: Run the shared contract on a packer that clears the placements accumulated so far only when it turns a too-wide item to fit. In the rotation fixture, `a` disappears when `long` turns, but the case passes because it examines only `long` and width overflow. The shared rotate coverage should require both boxes to remain placed.
- evidence: read
- severity: low
- size: line
- cause: oversize rotation case checks only the turned item
- confidence: sure

## An unsized float omits the incoming pane's available natural size
- where: src/tear.ts:389 (evaluateFloatPlacement)
- scenario: A content-sized child measured by its current ContainerHost is moved with floatNode into a tilted Warp-wrapped desktop, with a container extent and no size override. The incoming item has no natural dimensions even though the source host has them. Warp uses itemSize(incoming) to invert the float origin and falls back to point inversion or the preferred size, so the drawn top-left can miss the supplied point.
- evidence: read
- severity: medium
- size: function
- cause: incoming projection uses a bare node adapter
- confidence: sure

## A restored floating pane loses its position when wrapped headlessly
- where: src/tear.ts:141 (floatContext)
- scenario: Float a sized pane into floatingStrategy, serialize and deserialize into a fresh Store, and stack another pane onto it before mounting a ContainerHost. The restored container state still holds the original pane's position, but floatContext has no host or lastFloat entry for the new lifecycle. The wrapper receives no transferred slot and defaults to the strategy's seed position, while the old position entry and pane-local metadata remain.
- evidence: read
- severity: medium
- size: design
- cause: strategy lookup depends on ephemeral host or float-call registration
- confidence: sure

## A float can write a resize that its permission check never inspected
- where: src/tear.ts:312 (floatNode)
- scenario: Move a resize-locked, explicitly celled grid pane to a custom floating strategy whose pure hook preserves the pane's dimensions when incoming still has a cell and otherwise returns a default placement size. The preflight sees the cell and admits the patch. moveNode then clears the cell and the second evaluation returns a size patch, which is applied with force. A non-forced float should refuse the actual resize and roll back the move.
- evidence: read
- severity: medium
- size: function
- cause: forced commit of a different patch from the one validated
- confidence: sure

## Float placement sees a disappearing source stack as a destination resident
- where: src/tear.ts:300 (floatNode)
- scenario: Tear a tab out of an auto-unsplitting two-tab stack into its outer floating container. A custom float hook can use the destination items to choose an unoccupied slot, for example by lining up the incoming pane after all residents. The metadata callback runs before moveNode settles the departure, so the hook receives the outgoing stack instead of its promoted surviving tab and makes its decision using geometry that will disappear in the same transaction.
- evidence: read
- severity: medium
- size: design
- cause: destination projection runs before source departure settlement
- confidence: likely

## Disabling bounded cases also skips the explicit scroll-mode contract
- where: src/test-utils/pack-contract.ts:287 (describePackContract)
- scenario: Register a scroll-only packer with the documented bounded:false option. It works for omitted overflowMode but returns an empty layout for explicit overflowMode:'scroll'. The contract skips the explicit scroll comparison along with tests that require bounded bins, so the broken scroll path can pass.
- evidence: read
- severity: low
- size: line
- cause: scroll assertion nested in the unplaced-only suite
- confidence: sure

## Wrapping an implicitly floating pane can leave its old position behind
- where: src/tear.ts:655 (wrapDock)
- scenario: In a headless container using floatingStrategy() without an inner strategy, show a normally registered pane with empty placement and then float another pane into the container. The initial state records both panes. Stack the normally registered pane onto the explicitly floated one. The target slot moves to the wrapper, but wrapDock skips the source because it has no floating placement key. Its position remains in the outer state after it has become a tab.
- evidence: read
- severity: medium
- size: function
- cause: cleanup equates float ownership with explicit placement metadata
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 5 -->
