## A sized float exposes the old size to arrival observers and strategy settling
- where: src/tear.ts:326 (floatNode)
- scenario: Tear a tab with a 100×80 preferred size and a 400×300 tear size. The arrival patch already clears its old placement size when the synchronous node.moved listener runs, but that listener and the move's destination settling still see 100×80. A destination strategy or listener that positions arrivals from their preferred size commits geometry for the wrong size. The moved pane should already expose 400×300 at arrival.
- evidence: read
- severity: medium
- size: function
- cause: preferred size committed after move notifications and settling
- confidence: sure

## Wrapping a floating pane can leave a half-built split when a replacement hook rejects updated state
- where: src/tear.ts:529 (prepareFloatWrap)
- scenario: A custom floating strategy's replace hook accepts the original state. A synchronous node.registered listener updates the parent's state when the split wrapper registers, and replace then throws for that new state. splitInto has already registered and reordered the wrapper and can have updated selection before invoking replaceSlot. The split throws with those changes still present. A failed replacement must leave the original tree intact.
- evidence: read
- severity: medium
- size: design
- cause: fallible strategy recomputation after structural writes
- confidence: sure

## Docking within the same parent strips a pane's floating metadata without releasing its slot
- where: src/tear.ts:641 (prepareDock)
- scenario: Call dockNode with a floating pane's current parent ID and its current float strategy, as when a caller hands an already-docked operation its current destination again. moveNode performs a same-parent reorder, then cleanup deletes the float keys and restores the old size, while prepareRelease skips the same-parent case. For floatingStrategy the old position entry remains and can affect a later refloat. The operation should reject that destination or handle same-parent docking coherently.
- evidence: read
- severity: low
- size: function
- cause: metadata cleanup and release disagree on same-parent docks
- confidence: sure

## A custom floating strategy cannot set a fixed placement size when floatNode also receives a tear size
- where: src/tear.ts:434 (evaluateFloatPlacement)
- scenario: A float hook declares size among its keys and returns size to constrain the floating child, then the caller supplies a measured tear size through FloatInput.size. The patch unconditionally deletes the hook's size, even if there is no carried placement size to remove. The hook's freshly computed placement must survive or the input contract must explicitly exclude this combination.
- evidence: read
- severity: medium
- size: function
- cause: old-size cleanup overwrites the arrival patch
- confidence: sure

## Concurrent tests capture each other's trace lines
- where: src/test-utils/capture-trace.ts:35 (refreshCapture)
- scenario: Two Vitest concurrent tests each capture store traces across an await. While the second capture is active, store operations resumed by the first test append to the second test's lines. The first test misses its own trace and the second sees a foreign trace even with the same category. Each test's capture should follow its own test context or reject concurrent use.
- evidence: read
- severity: low
- size: design
- cause: process-wide latest capture and sink
- confidence: sure

## An atomic affordance fixture can leave the first pane patched when the second patch fails
- where: src/test-utils/dispatch-strategy-affordance.ts:13 (dispatchStrategyAffordance)
- scenario: Dispatch a two-pane resize against fixture items for A and B while B has lock.resize in the fixture store. A's proposed size is written first and B's size write throws. With a proposal carrying APPLY_ATOMIC_PLACEMENT, transact still leaves A's write in place. The fixture driver should validate all proposals before applying the atomic group.
- evidence: read
- severity: low
- size: function
- cause: placement validation interleaved with writes in a non-rollback transaction
- confidence: sure

## One callback that queues a finite batch can trip the fake clock's runaway guard
- where: src/test-utils/fake-clock.ts:83 (FakeClock.advance)
- scenario: Queue one timer at 10 ms whose callback posts 10,001 independent zero-delay callbacks, such as a deferred bulk fixture setup. advance(10) runs 10,000 of those callbacks, then throws and leaves the last pending. The same batch queued before advance is exempt. A finite fan-out should drain in the same advance regardless of when the batch was queued.
- evidence: read
- severity: low
- size: design
- cause: runaway detection counts newly queued timers without distinguishing independent work
- confidence: sure

## Packing option equivalence can pass when the strategy overwrites a reused result
- where: src/test-utils/pack-contract.ts:450 (describePackContract)
- scenario: A packer reuses a result map and wrongly treats an array sort as input order. The scalar height call returns a height-sorted map, but the next call overwrites the same map before toEqual compares it with height. The one-order array test passes even though the rectangles differ. Capture the expected result before later calls, as the determinism and overflow-equivalence checks already do.
- evidence: read
- severity: low
- size: function
- cause: comparison baseline aliases strategy-owned mutable output
- confidence: sure

## Packing option equivalence misses changes to placement iteration order
- where: src/test-utils/pack-contract.ts:450 (describePackContract)
- scenario: A strategy given sort: ['height'] computes the same rectangles as sort: 'height' but emits its map in height order, whereas the scalar option emits it in input order. The array equivalence assertion uses toEqual on the result, which compares the Map entries without checking iteration order. The dedicated order tests exercise scalar sort values, so this regression in the array path passes.
- evidence: read
- severity: low
- size: line
- cause: order-insensitive equality for an ordered result contract
- confidence: sure

## A strategy that mutates the shared boxes can corrupt later contract cases
- where: src/test-utils/pack-contract.ts:102 (describePackContract)
- scenario: A candidate packer sorts its input array in place for rotate or another packing option. Multiple cases pass the same boxes array, so a later case builds expected order or a comparison fixture using the previously mutated order. The original order is lost and results depend on which cases ran first. Each case should have its own inputs and check input order against a snapshot where it matters.
- evidence: read
- severity: low
- size: function
- cause: mutable layout fixtures shared across test cases
- confidence: sure

## A drop can commit stale float state to a reinstalled strategy
- where: src/tear.ts:319 (floatNode)
- scenario: A synchronous transit-claim listener switches the destination from floating to strip and then back to floating as part of a layout reset. The state callback sees the original lifecycle and strategy ID and installs the position map calculated before the reset, resurrecting old positions. The callback should verify that the original strategy installation is still active.
- evidence: read
- severity: medium
- size: function
- cause: strategy ID used as installation identity
- confidence: sure

## A wrap plans live geometry using stale collapse decisions
- where: src/tear.ts:493 (prepareFloatWrap)
- scenario: Under lifecycle throttling, show the first child of a collapsed floating group and wrap the group immediately while that child is still hidden in published state. The wrap projects live children but uses childToLayoutItem, whose collapse policy reads published descendants. A replacement strategy that consumes the incumbent's collapse extent or derives its position through layout can preserve the collapsed slot even though the live group has expanded. Use the live collapse view consistently for the structural operation.
- evidence: read
- severity: low
- size: function
- cause: truth children combined with published collapse lookup
- confidence: sure

## Dock cleanup can overwrite a resize made during transit
- where: src/tear.ts:674 (prepareDock)
- scenario: Float a pane from a fixed width of 180 px with a tear size. Start docking it, and let a synchronous transit listener write a new placement width of 260 px, for example in response to the receiving container's dimensions. The precomputed dock patch restores the old 180 px even though dockPlacementFor would preserve the 260 px if it saw the live placement. Preserve the newer write when applying cleanup.
- evidence: read
- severity: medium
- size: function
- cause: preflight size restoration applied without checking for intervening placement writes
- confidence: sure

## Wrapping a pane drops the placement patch returned by the float hook
- where: src/tear.ts:508 (prepareFloatWrap)
- scenario: A custom float strategy supplies place and release but no replace. It stores some position in state and also updates placement offsets from the measured slot when placing a new ID. Wrapping a floating pane calls place for the wrapper, then takes only its state. The wrapper retains the incumbent's copied offsets even when the hook returned different placement for its new slot. Apply both parts of the fallback result.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: slot replacement discards the hook's placement output
- confidence: sure

## A detached host can leave an obsolete float strategy available after reinstall
- where: src/tear.ts:123 (floatContext)
- scenario: Float a pane, detach its host, and switch the parent away from and back to the original strategy ID. Then wrap the pane before mounting another host. The fallback uses the float hook and viewport saved before either strategy change, even if the same ID now names a different implementation. The old hook can seed incompatible state or compute a slot for the obsolete viewport.
- evidence: read
- severity: low
- size: function
- cause: fallback cache survives the strategy installation that supplied it
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
<!-- done: 15 findings, files read: 5 -->
