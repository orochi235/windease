## A release hook can throw after a tear or dock has already moved the child
- where: src/tear.ts:111 (prepareRelease)
- scenario: Use a custom float release hook that accepts the source's pre-move state and rejects an incompatible state. As in the departure-cleanup test, a synchronous node.moved listener can replace the source state. When that replacement is incompatible, the helper calls release again after moving the child and throws with the move committed and source cleanup unfinished. Release work that can fail needs to finish before mutation.
- evidence: read
- severity: medium
- size: design
- cause: release hook reevaluated after mutation
- confidence: sure

## Docking from an arrange-locked floating container leaves its saved corner behind
- where: src/tear.ts:89 (prepareRelease)
- scenario: Use the documented headless floatNode and dockNode calls without a ContainerHost. Float a child into a floating container, set that container's lock to { arrange: true }, and dock into an unlocked stack. The move is allowed because dragOut is unlocked, but the source's at entry stays behind. Repeating with distinct children accumulates departed entries. An attached host's departure path already removes these entries using a forced state write.
- evidence: read
- severity: medium
- size: function
- cause: departure cleanup uses the arrange guard
- confidence: sure

## A custom float hook's arriving cell is erased by the move
- where: src/tear.ts:166 (floatNode)
- scenario: A custom floating strategy uses placement.cell to remember the snapped cell for a free-positioned child and returns that key from place. The projected placement contains the new cell, but a cross-parent float patches it before moveNode clears cell as old-parent metadata. The destination receives the child without the cell its hook wrote.
- evidence: read
- severity: low
- size: function
- cause: arrival patch applied to source membership
- confidence: sure

## Concurrent tests steal each other's trace captures
- where: src/test-utils/capture-trace.ts:36 (captureLog)
- scenario: One Vitest it.concurrent case captures store traces and awaits work. A second case captures layout traces before the first resumes. The first case's store trace is now disabled, and when both cases capture the same category the first case's trace instead lands in the second case's lines. The documented per-test capture needs isolation or an explicit rejection of overlapping tests.
- evidence: read
- severity: medium
- size: design
- cause: module-wide capture ownership follows creation order
- confidence: sure

## Ordinary console messages with a trace-like prefix disappear during capture
- where: src/test-utils/capture-trace.ts:37 (captureLog)
- scenario: With captureTrace('store') active, application code logs a single string such as console.log('[windease:store] diagnostics ready'). The helper swallows the normal log and records a trace line ending in undefined. Ordinary logs should be forwarded and excluded from the trace assertions.
- evidence: read
- severity: low
- size: line
- cause: prefix-only identification of trace calls
- confidence: sure

## A finite batch of timers trips the fake clock's runaway guard
- where: src/test-utils/fake-clock.ts:78 (FakeClock.advance)
- scenario: A test schedules 10,001 independent callbacks at 10 ms to simulate a large same-deadline batch, then advances by 10 ms. The last timer remains pending and advance throws even though none of the callbacks schedules another timer. All timers in the finite batch should fire during that advance.
- evidence: read
- severity: low
- size: function
- cause: initially queued callbacks count toward the runaway limit
- confidence: sure

## The default-order test passes when a packer swaps later items
- where: src/test-utils/pack-contract.ts:186 (describePackContract)
- scenario: A packer leaves the first item at the origin but swaps tall and mid when sort is omitted or set to none. The first assertion checks only short, and the second compares the same incorrect arrangement in both modes. The test claiming input-order layout should check the other two items' coordinates.
- evidence: read
- severity: low
- size: line
- cause: order assertion observes only the first item
- confidence: sure

## The packing contract treats a resizing packer as fixed-size in the rearrangement cases
- where: src/test-utils/pack-contract.ts:259 (describePackContract)
- scenario: A packer that preserves aspect while resizing and supports sorting and rotation registers with { scales: true, rearranges: true }. The base checks use aspect, but the rotation and sorting checks still demand the original dimensions, and the rotation case for an overwide item demands turning even when it can shrink to fit. The documented scales option should apply consistently to those checks.
- evidence: read
- severity: low
- size: design
- cause: rearrangement clauses assume fixed-size packing
- confidence: sure

## A float refused for structural reentrancy still writes placement and state
- where: src/tear.ts:164 (floatNode)
- scenario: A synchronous node.moved listener calls floatNode for another tab as part of an application response to the move. The store correctly refuses the nested move with structural-reentrancy, but floatNode has already written the tab's preferred size and floating placement and may have added its position to the destination state. The rejected operation should leave the second tab and destination state untouched.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: structural preflight happens after metadata writes
- confidence: sure

## Float state seeding omits collapse information that layout supplies
- where: src/tear.ts:28 (containerStateFor)
- scenario: A custom floating strategy seeds its state from the collapsed sizes reported for its children. The host's first layout passes collapse-aware items, but before any state is persisted a float into the same container seeds from plain nodeToLayoutItem projections. The hook can then persist a different initial state using the expanded geometry of a collapsed child. The fallback should use the same collapse projection as layout.
- evidence: read
- severity: low
- size: line
- cause: raw item adapter bypasses collapse projection
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 10 findings, files read: 4 -->
