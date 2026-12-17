## The packing contract's depth test passes if a strategy drops all the boxes
- where: src/test-utils/pack-contract.ts:205 (describePackContract)
- scenario: A packing strategy returns an empty placements map, empty affordances, and no unplaced for the 40-box fixture → the test named "emits every rect at z 0" passes because every on the empty array is true. It should require a rect for each input before checking depth.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: line
- cause: vacuous every assertion
- confidence: sure

## Direct seam dispatch lets an observer split a two-pane resize
- where: src/test-utils/dispatch-strategy-affordance.ts:48 (dispatchStrategyAffordance)
- scenario: Use the helper's existing two-pane seam fixture and have the first pane's placement listener move the second pane to a different container. Without an atomic proposal callback, the listener runs after the first patch, and the second patch is skipped as stale. The listener observes a half-resized seam, whereas ContainerHost brackets a multi-pane dispatch and delivers listeners after both patches.
- evidence: read
- severity: medium
- fix: src/test-utils/dispatch-strategy-affordance.ts
- size: line
- cause: transaction depends on the proposal callback rather than batch size
- confidence: sure

## Concurrent tests capture each other's trace lines
- where: src/test-utils/capture-trace.ts:35 (refreshCapture)
- scenario: Two Vitest test.concurrent cases each call captureTrace('store') and await a promise before performing a store operation. While their captures overlap, the earlier case's trace lines go to the later case's buffer, so both cases can assert against the wrong log.
- evidence: read
- severity: low
- fix: src/test-utils/capture-trace.ts
- size: design
- cause: one process-wide sink with no test-context isolation
- confidence: sure

## A float can cache the outgoing strategy under its replacement
- where: src/tear.ts:322 (floatNode)
- scenario: A mounted floating strategy's land hook changes its container to strip after a tab arrives. floatNode snapshots the destination installation after moveNode runs that hook, then associates the old floating strategy with the new strip installation. A subsequent stack or split in that parent can fall back to the old hook and write floating state into the strip container.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: strategy identity captured after move participants run
- confidence: sure

## A transferred float loses the source pane's measured extent
- where: src/tear.ts:389 (evaluateFloatPlacement)
- scenario: A host measures a content-sized tab and calls floatNode into a tilted Warp desktop with a container extent and without a size override. The hook's incoming item has hints but no natural size. Warp uses preferred size or falls back to point inversion, so the projected window can land away from the requested corner when the destination host measures the actual pane.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: incoming item bypasses the measurement projection
- confidence: sure

## Float wrap previews and commits disagree about whether replace preserves a slot
- where: src/tear.ts:582 (floatWrapProjection)
- scenario: A custom strategy implements a state-only float with empty keys and a replace hook that returns undefined for tiled children, as the hook contract allows. It omits the optional floats predicate. A tiled target with a 100px preferred width and a 200px measured width is projected as a wrapper with a 200px preferred width because floats defaults to true. The committed wrapper retains the 100px hint because replace returned undefined, so a drop policy checking the projected hint can decide against the wrong width.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: projection infers success from a different predicate than the commit
- confidence: likely

## Wrapping an implicitly positioned desktop window loses its measured size
- where: src/tear.ts:727 (prepareFloatWrap)
- scenario: A desktop window uses content sizing and its host measures it at 200×100. It has no preferred size and uses the desktop's automatic cascade, so it has no placement x or y. Stack a second pane onto it. The old window is visible, but the wrapper gets no preferred size and is unplaced until the host obtains a new measurement. A headless host that measured the original window can lose the wrapper entirely. The wrap should carry forward the measured outer extent just as it does for a window with explicit coordinates.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: implicit desktop positions do not qualify for wrap sizing
- confidence: sure

## The committed float patch can bypass a resize lock
- where: src/tear.ts:312 (floatNode)
- scenario: Move a resize-locked grid child with placement.cell into a custom floating strategy that keeps an incoming child's own dimensions when a cell is present and writes placement.size otherwise. Preflight observes cell and validates a patch without size. moveNode clears cell before the second call to place, so the resulting size patch is forced through despite lock.resize.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: the final hook result uses force after validating only the first result
- confidence: sure

## Wrapping a state-backed float drops its slot when its optional placement key is absent
- where: src/tear.ts:627 (prepareFloatSlot)
- scenario: A custom strategy declares keys ['anchor'], writes anchor only when snapped, and stores free positions by pane ID in container state. It provides release but leaves the optional replace and depart hooks out. Stack a pane onto an unsnapped window. The slot transfer returns before consulting release because there is no anchor value, and wrapDock skips cleanup for the same reason. The wrapper loses the window's floating position and the departing window's position remains stored.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: presence of placement keys is used as a proxy for state ownership
- confidence: sure

## The imperative tear example can move a tab into an unplaced state
- where: src/tear.ts:313 (floatNode)
- scenario: Run the README's floatNode button example on an ordinary stack tab with no preferred size or measured content. Dragging the same tab supplies the stack body's extent, but the example supplies only a point. The imperative move succeeds and the floating strategy leaves the tab unplaced because both dimensions are zero. The example needs to supply the stack body's size or state the sizing prerequisite so the tab appears after the move.
- evidence: read
- severity: low
- fix: README.md, docs/concepts.md
- size: line
- cause: imperative example omits the size provided by the drag path
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 5 -->
