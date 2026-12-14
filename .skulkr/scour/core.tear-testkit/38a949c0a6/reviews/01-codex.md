## A float hook can reject a tear after the tab's size has already changed
- where: src/tear.ts:117 (floatNode)
- scenario: A custom desktop-style float hook writes `placement.size` to establish the window's initial extent. Tear a tab with `lock.resize` and a stack-provided size. The preferred size changes before `patchPlacement` throws, leaving the tab in the stack with the new size instead of rejecting it without changes. A hook patch containing the reserved `pinned` key has the same partial-write failure.
- evidence: read
- severity: medium
- fix: src/store.ts
- size: function
- cause: placement patch validation happens after the hint write
- confidence: sure

## Docking can move a window before its placement cleanup is rejected
- where: src/tear.ts:162 (dockNode)
- scenario: A custom floating strategy declares `size` among its float keys. Float a window, then lock its resize axis and dock it into a stack. The move succeeds and clearing `size` throws, leaving the window in the stack with floating placement and its old source state intact. Docking should validate the cleanup before changing parents.
- evidence: read
- severity: medium
- fix: src/store.ts
- size: function
- cause: placement cleanup is validated after the move
- confidence: sure

## A throwing release hook leaves a partially completed dock
- where: src/tear.ts:169 (dockNode)
- scenario: A custom floating strategy's pure release hook rejects persisted state from an older version of that strategy. Docking moves the window and clears its floating placement before the hook throws. The caller gets a failed dock with the window already in the stack and its source entry unreleased.
- evidence: read
- severity: medium
- size: function
- cause: custom release runs after irreversible writes
- confidence: sure

## A tab's existing sizing can silently override the requested tear size
- where: src/tear.ts:118 (floatNode)
- scenario: Tear a tab carrying a fixed `placement.size` of 240 by 160 into a desktop when the stack supplies `tearSize` of 500 by 320. The move carries the placement and desktop's `itemSize` reads it before the preferred hint, so the window opens at 240 by 160. A measured natural size can likewise take precedence in desktop or floating. The documented tear size should govern the floated window.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts, src/layout/floating.ts
- size: design
- cause: requested dimensions are stored as a fallback hint
- confidence: sure

## Repositioning a floated window with a new size loses its original preferred size
- where: src/tear.ts:114 (floatNode)
- scenario: Float a tab with preferred size 200 by 100 at 400 by 300, then call `floatNode` again to place it at a new point and size it to 500 by 350. Docking restores 400 by 300 instead of the tab's original 200 by 100.
- evidence: read
- severity: medium
- size: function
- cause: each float overwrites the original size record
- confidence: sure

## Docking with force leaves state behind in an arrange-locked source
- where: src/tear.ts:157 (dockNode)
- scenario: Float a child into a floating container, lock the container's arrange axis, then dock with `{ force: true }`. The move succeeds but its old position remains in the source's `state.at`, even though force allows the state write. Repeated forced docks can accumulate departed child IDs.
- evidence: read
- severity: low
- size: line
- cause: source-state guard ignores the force option
- confidence: sure

## Tear and layout seed different state for the same uninitialized container
- where: src/tear.ts:19 (containerStateFor)
- scenario: A stateful strategy seeds from each item's placement. Before a state is persisted, `ContainerHost.layout` seeds with ID-only items, while a tear into the same container seeds with projected placement and hints. A floating wrapper's seed, for example, passes different tiled item lists to its inner strategy when an existing child has `floating: true`. Its existing layout can change on the first tear because the tear persists state derived from a different input.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: design
- cause: independent initial-state input projections
- confidence: sure

## A cleared floating state works in layout but throws during a tear
- where: src/tear.ts:18 (containerStateFor)
- scenario: A host clears a floating container's state with `setContainerState(id, null)`. Container layout uses its seed and works. Tearing into it passes null to the floating hook, which reads `state.at` and throws, so the tab cannot be torn into a container that otherwise lays out correctly.
- evidence: read
- severity: medium
- size: line
- cause: seed fallback tests undefined instead of nullish state
- confidence: sure

## Moving a floating child with floatNode leaves its previous corner behind
- where: src/tear.ts:123 (floatNode)
- scenario: Use the public helper to place a floating window in a second floating container. Its new container records the new corner and the source retains the child's old `at` entry. Repeated transfers of different windows leave state for departed children in the original container and in serialized snapshots.
- evidence: read
- severity: low
- size: design
- cause: float transfers never release the source strategy's state
- confidence: sure

## Stopping nested trace captures out of order leaks the outer capture
- where: src/test-utils/capture-trace.ts:45 (captureTrace)
- scenario: Start a store capture, start a layout capture, stop the store capture, then stop the layout capture. The first stop removes the live layout capture and the second restores the stopped store capture and its categories. Both automatic finish callbacks are then no-ops, leaving a logger wrapper installed for the next test.
- evidence: read
- severity: medium
- size: design
- cause: each capture restores its own snapshot of global state
- confidence: sure

## Global regular expressions skip matching trace lines
- where: src/test-utils/capture-trace.ts:55 (captureTrace)
- scenario: Emit two lines ending in `removed` and call `matching(/removed$/g)`. The second test starts from the first line's ending index and misses the second line. A caller can also get a different answer on its next use of the same pattern because matching mutates its `lastIndex`.
- evidence: read
- severity: low
- size: function
- cause: stateful regular expression reused across independent lines
- confidence: sure

## A nested clock advance can move fake time backwards
- where: src/test-utils/fake-clock.ts:69 (advance)
- scenario: A timer due at 10 ms calls `advance(20)` to simulate elapsed work and observes time 30. The outer `advance(15)` then sets time back to 15. Timers scheduled after it returns can run at timestamps earlier than timestamps already observed.
- evidence: read
- severity: low
- size: function
- cause: outer advance restores an obsolete target
- confidence: sure

## The fake clock's runaway guard aborts timers that are making progress
- where: src/test-utils/fake-clock.ts:60 (advance)
- scenario: A fake-timer test models a 60 Hz periodic task over three simulated minutes with a callback that reschedules at each frame. The advance throws at the 10,001st frame despite each callback advancing the clock and the schedule ending within the requested window.
- evidence: read
- severity: low
- size: function
- cause: total fire count substitutes for a nonprogress check
- confidence: sure

## The pack contract executes unsupported options during skipped suite collection
- where: src/test-utils/pack-contract.ts:185 (describePackContract)
- scenario: Register a stream-order packer with `rearranges: false` that throws on unsupported rotation or sorting options. Vitest collects the skipped suites by invoking their factories, and those factories call `runPack` outside the individual tests. Collection fails although the option says those clauses are skipped.
- evidence: read
- severity: medium
- size: function
- cause: strategy execution in skipped suite factories
- confidence: sure

## The default-order assertion accepts a packer that always sorts
- where: src/test-utils/pack-contract.ts:179 (describePackContract)
- scenario: A regression makes both omitted sort and explicit `sort: 'none'` sort boxes by height. The two results remain equal, and the named default-order test passes even though the given input order did not govern placement.
- evidence: read
- severity: low
- size: function
- cause: two equivalent paths compared without an independent order expectation
- confidence: sure

## The bounded-bin contract misses placements outside its top and left edges
- where: src/test-utils/pack-contract.ts:191 (describePackContract)
- scenario: A packer offsets its bounded placements by one pixel up or left, while retaining their sizes and relative gaps and reporting no overflow. For the assorted-box bin, the inside-container assertion passes because it checks only right and bottom edges.
- evidence: read
- severity: low
- size: line
- cause: missing lower-bound assertions
- confidence: sure

## The square rotation assertion passes if the packer drops every square
- where: src/test-utils/pack-contract.ts:268 (describePackContract)
- scenario: A rotation regression sends every square to unplaced and returns an empty channels map. The square fixture passes because every value of that empty map satisfies the predicate. The test should check that each input square was placed with a zero rotation channel.
- evidence: read
- severity: low
- size: function
- cause: universal assertion on an unchecked result set
- confidence: sure

## The exact-width row assertion passes after losing boxes
- where: src/test-utils/pack-contract.ts:121 (describePackContract)
- scenario: A packer handles accumulated width drift by sending the last of six equal boxes to unplaced. The remaining five share row zero and report no overflow, so the test of keeping all six together still passes.
- evidence: read
- severity: low
- size: line
- cause: row positions checked without checking placement completeness
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 18 findings, files read: 4 -->
