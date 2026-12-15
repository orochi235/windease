## A source release hook can throw after the child has docked
- where: src/tear.ts:111 (prepareRelease)
- scenario: Use a custom floating strategy whose release validates its saved position table, and a node.moved listener that replaces the source state with a reset record while the child departs. Release succeeds against the original state during preparation but throws against the replacement after the move and dock metadata have committed. The caller receives a failure with the child already docked, despite the prevalidation guarantee.
- evidence: read
- severity: medium
- size: design
- cause: a user hook is called again after structural mutations
- confidence: sure

## A source release that starts as a no-op misses state written during departure
- where: src/tear.ts:95 (prepareRelease)
- scenario: Float a child into a floating container, clear or reset the container's saved positions, then dock it while a node.moved listener writes an updated position table that includes the departing child. The original release returns its input and preparation drops the cleanup callback. The saved position survives and can be reused when the child returns.
- evidence: read
- severity: low
- size: function
- cause: early return uses only the pre-move state
- confidence: sure

## Floating drops a cell written by the destination hook
- where: src/tear.ts:167 (floatNode)
- scenario: A custom destination strategy uses placement.cell as part of its float hook's placement and acceptance policy. The hover projection receives the new cell, and floatNode writes it before moving, but moveNode clears it because it was not supplied as arrivalPlacement. The accepted drop reaches the destination without the cell the destination hook supplied.
- evidence: read
- severity: medium
- size: function
- cause: destination placement is applied before move cleanup
- confidence: sure

## Concurrent tests route their traces into whichever capture started last
- where: src/test-utils/capture-trace.ts:36 (captureLog)
- scenario: Two concurrent Vitest cases each capture store traces. Test A awaits work, B starts its capture, then A resumes and emits a trace. A's capture misses it and B sees A's line. If the cases request different categories, B can also disable A's trace before it reaches the collector.
- evidence: read
- severity: medium
- size: design
- cause: global collector and filter are selected by capture order instead of test context
- confidence: sure

## A lock set by a hint observer leaves a failed float partially applied
- where: src/tear.ts:168 (floatNode)
- scenario: A host listens to node.hintsChanged and locks movement when a pane's preferred size changes. Tearing that pane out with a body size passes the early move guard. Writing the hint synchronously locks the pane, then floatNode writes placement and floating state before moveNode rejects it. The pane remains docked with the new hint and float placement, and the destination holds a position for a child that never arrived.
- evidence: read
- severity: medium
- size: design
- cause: move validation is repeated after observable writes
- confidence: sure

## A free-form sizeRecord can prevent a pane from floating or docking
- where: src/tear.ts:212 (floatPlacementFor)
- scenario: An application uses its documented per-membership placement bag for sizeRecord: { width: 240 } and gives the pane preferredSize: { w: 240, h: 180 }. The float path reads the application's bag as an internal record and sameSize dereferences the missing wrote field. Docking through a floating strategy makes the same assumption. The pane cannot complete the operation.
- evidence: read
- severity: low
- size: function
- cause: unvalidated internal metadata in an open placement bag
- confidence: sure

## A tear with an explicit size discards the destination hook's size placement
- where: src/tear.ts:232 (floatPlacementFor)
- scenario: A custom floating strategy returns placement.size to encode the dimensions it wants at the drop point. With an explicit tearSize or ordinary measured stack-body size, floatPlacementFor overwrites the returned size with undefined. The strategy receives no size placement even though it declared and wrote that key. The same hook result is preserved when the caller omits FloatInput.size.
- evidence: read
- severity: low
- size: function
- cause: the old placement size and the hook's new size are cleared together
- confidence: sure

## The packing contract skips bounded mode for justified rows
- where: src/test-utils/pack-contract.ts:190 (describePackContract)
- scenario: The justified suite uses rearranges: false, which skips every bounded-mode clause even though justifiedStrategy supports overflowMode: 'unplaced'. A regression that makes it ignore that option survives the shared contract. The bounded validity checks for fitting rects, no overflow and complete accounting apply even to a packer that only accepts an ordered prefix.
- evidence: read
- severity: low
- size: design
- cause: bounded-mode support is conflated with order-changing features
- confidence: sure

## The packing contract accepts an incomplete sort after the first item
- where: src/test-utils/pack-contract.ts:345 (describePackContract)
- scenario: A shelf sorter puts the maximum-height item first and then packs everything else in its original order. The height contract still passes because it checks the first origin, pair spacing, sizes, result key order and determinism. A caller using height sort gets rows packed in the wrong order after the first item.
- evidence: read
- severity: low
- size: function
- cause: only the first spatial position is checked against the requested sort
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 9 findings, files read: 4 -->
