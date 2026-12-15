## Float arrivals run destination hooks before the supplied size is installed
- where: src/tear.ts:327 (floatNode)
- scenario: Float a tab with preferred size 100×90 using a tear size of 300×200 into a mounted floating strategy whose land hook records the arriving item's size. The move emits arrival and settles transit before floatNode sets the new hints, so the hook observes 100×90 even though the placement already carries the float size record and the pane finishes at 300×200.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preferred-size write occurs after move settlement
- confidence: sure

## Direct affordance fixtures can leave half a seam resize applied
- where: src/test-utils/dispatch-strategy-affordance.ts:15 (dispatchStrategyAffordance)
- scenario: Drive a two-pane strip seam directly using fixture geometry and a store whose second pane has a resize lock. The helper patches the first pane before the second patch throws, leaving a partial resize. The host prevalidates the batch before writing either pane.
- evidence: read
- severity: low
- fix:
- size: function
- cause: placement validation interleaved with writes
- confidence: sure

## Concurrent tests can capture each other's trace lines
- where: src/test-utils/capture-trace.ts:35 (refreshCapture)
- scenario: Two concurrent async Vitest tests each capture store traces before awaiting work. While both captures are active, a store trace from the first test is appended to the second test's lines and is absent from the first test's lines.
- evidence: read
- severity: low
- fix: src/trace.ts
- size: design
- cause: process-wide capture stack shared by concurrent tests
- confidence: sure

## Wrapping a pane can leave its state-only floating slot behind
- where: src/tear.ts:487 (prepareFloatWrap)
- scenario: Mount a custom strategy whose float hook stores positions entirely in container state, returns an empty placement patch, and implements release without replace. Float a pane without a size, then stack another pane onto it. With no placement keys or size record, the wrap skips the layout/place fallback and release, so the wrapper loses the pane's position and the old child ID stays in the parent's state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: float ownership inferred from placement metadata alone
- confidence: sure

## A replacement hook can throw after a stack wrapper is already registered
- where: src/tear.ts:529 (prepareFloatWrap)
- scenario: A mounted custom floating strategy implements replace and requires its persisted state to describe the incumbent slot. A synchronous node.registered listener clears or changes that state when the new wrapper registers. If it changes the state to a defined state without the slot, replaceSlot calls the hook again with that state and propagates its error. The visible wrapper has already been registered and reordered, while both intended children remain outside it.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/split.ts
- size: design
- cause: fallible strategy hook rerun after structural mutation
- confidence: sure

## Float and dock accept a stale strategy after a round-trip strategy change
- where: src/tear.ts:266 (floatNode), src/tear.ts:664 (prepareDock)
- scenario: A transaction.begin listener switches a destination from desktop to strip and back to desktop, or makes the same switch on the source of a dock. The public strategy changes replace the installation and clear its state, but the recheck accepts the original hook because the node lifecycle and final strategy ID still match. The prepared operation writes metadata for the superseded installation instead of refusing it as it would if the listener left the strategy at strip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strategy ID comparison misses installation replacement
- confidence: sure

## The sort-list equivalence checks can pass with reordered result maps
- where: src/test-utils/pack-contract.ts:453 (describePackContract)
- scenario: A packer handles scalar 'height' using its normal input-ordered result map, but builds the map in descending-height order when given ['height']. If each key still has the same rect, Map equality passes and the suite accepts a result order that violates the packer contract. The same suite's expectSameLayout helper compares key order explicitly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: order-insensitive Map equality
- confidence: sure

## A finite batch queued by one timer trips the same-time runaway guard
- where: src/test-utils/fake-clock.ts:81 (FakeClock.advance)
- scenario: Take the existing 10,001 independent same-deadline timers case in fake-clock.test.ts and queue that batch from a single timer at t=10 with delay zero, as a deferred fan-out. advance(10) fires only the first 10,000 independent callbacks, then throws and leaves the last pending, even though none of those callbacks schedules more work.
- evidence: read
- severity: low
- fix:
- size: design
- cause: same-time budget counts independent callbacks as recursive work
- confidence: sure

## An unpersisted float release loses the source host's measurements
- where: src/tear.ts:36 (containerStateFor)
- scenario: A mounted custom floating strategy initially seeds a position map from measured resident widths, and its release removes the departing child's entry. Set a natural width of 200 on a content-sized sibling through ContainerHost, leave container state unpersisted, and dock another child. The host seeds with width 200, but prepareRelease seeds without natural sizes and then persists that result, so the sibling falls back to its preferred width even though its measurement is still present.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback state projection omits mounted measurements
- confidence: sure

## A floated pane loses its saved slot when wrapped after snapshot restore
- where: src/tear.ts:124 (floatContext)
- scenario: Float a pane with floatingStrategy, serialize and deserialize the store, then call stackNodes on that pane before mounting a host, as in the host-free wrap path. The restored node has a new lifecycle, so lastFloat cannot recover its strategy. The wrap copies the floating flag but leaves the saved position under the old child ID and leaves the child's float metadata in the new stack. When a host mounts, the wrapper uses a default position instead of the saved slot.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/split.ts
- size: design
- cause: host-free strategy lookup depends on transient lifecycle identity
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 5 -->
