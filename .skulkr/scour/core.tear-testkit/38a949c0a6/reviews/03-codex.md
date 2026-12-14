## Floating a child twice loses its original preferred size
- where: src/tear.ts:114 (floatNode)
- scenario: Float a tab whose preferred size is 160×100 with size 300×200, then call floatNode again on the floating child with size 400×250 and dock it. Docking restores 300×200 because the second float replaced the record. The original 160×100 preference should be restored when leaving the floating layout.
- evidence: read
- severity: medium
- size: function
- cause: repeat float overwrites the original size record
- confidence: sure

## A rejected float can still change the child's preferred size
- where: src/tear.ts:118 (floatNode)
- scenario: Use a custom float hook that returns a placement size for a child with lock.resize and call floatNode with a tear size. The hint changes, then patchPlacement throws LockedError. The child stays in its old parent with the new preferred size. The locked operation should leave the hint untouched.
- evidence: read
- severity: medium
- size: function
- cause: hook placement is validated after the hint mutation
- confidence: sure

## Docking can move the child before its release hook fails
- where: src/tear.ts:169 (dockNode)
- scenario: A custom float strategy's release hook rejects incompatible persisted state by throwing. Docking has already moved the child and cleared its float placement before that hook runs, so the caller receives a failure after the tab moved and the old strategy still retains its entry. Release should be evaluated before committing the dock.
- evidence: read
- severity: medium
- size: function
- cause: custom release hook runs after irreversible mutations
- confidence: sure

## Clearing a locked placement size can leave a dock half completed
- where: src/tear.ts:163 (dockNode)
- scenario: A custom float strategy declares size among its placement keys and a host locks the floating child's resize axis before docking it. moveNode succeeds, then clearing size throws LockedError. The child ends up in the stack with the old float placement and state. The lock refusal should happen before the move.
- evidence: read
- severity: medium
- size: function
- cause: placement cleanup is validated after moving
- confidence: sure

## A forced dock leaves stale float state under a source arrange lock
- where: src/tear.ts:158 (dockNode)
- scenario: Force-dock a child out of an arrange-locked floating container that remains mounted. The move succeeds but the floating strategy retains the child's entry in state.at because dockNode skips release. The force option should let the source-state cleanup bypass the arrange lock too.
- evidence: read
- severity: medium
- size: line
- cause: source lock check ignores force
- confidence: sure

## Stopping two trace captures out of order reinstalls a stopped capture
- where: src/test-utils/capture-trace.ts:45 (captureTrace)
- scenario: Within one test, start a layout capture, start a store capture, then stop them in creation order. The first stop removes the second capture's console wrapper while it is still active. The second stop reinstalls the first capture's stale wrapper and trace config. The automatic cleanup then does nothing because both captures are marked inactive. After both stops, the console and trace config should match their original values.
- evidence: read
- severity: medium
- size: design
- cause: independent snapshots require last-in-first-out teardown
- confidence: sure

## Global and sticky regular expressions can skip matching trace lines
- where: src/test-utils/capture-trace.ts:55 (captureTrace)
- scenario: Capture two lines containing the word held and call matching(/held/g). The first match advances lastIndex, so the next line can be skipped even when it contains held at the same position. Reusing the same pattern can also change the answer. Each line should be tested independently without changing the caller's regex state.
- evidence: read
- severity: low
- size: function
- cause: RegExp.test state is shared across lines
- confidence: sure

## A fixed-size tab ignores the documented tear size on desktop
- where: src/tear.ts:118 (floatNode)
- scenario: Give a tab a fixed placement size of 160×100, then tear it into desktop from a stack configured with tearSize 240×200. floatNode writes only preferredSize and carries the existing placement size into desktop, where itemSize reads placement.size first. The tab appears at 160×100 despite the explicit tear size.
- evidence: read
- severity: medium
- size: design
- cause: tear size is written below the existing placement size in sizing precedence
- confidence: sure

## Clearing persisted state to null can make floating throw while layout still works
- where: src/tear.ts:18 (containerStateFor)
- scenario: Reset a floating container with setContainerState(parentId, null). ContainerHost treats null as unset and renders with seeded state. Tearing a tab into the same container passes null to floating.place, which reads state.at and throws. Both paths should seed the same state.
- evidence: read
- severity: medium
- size: line
- cause: tear and layout use different tests for absent state
- confidence: sure

## The documented registry lookup cannot be passed directly to floatNode
- where: src/tear.ts:77 (floatNode)
- scenario: Copy the README's host-code example with a StrategyRegistry and strict null checking. registry.get('studio-floating') returns a strategy or undefined, but floatNode requires a strategy. The example fails to typecheck even when the registry contains that key.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: example omits the registry lookup guard
- confidence: sure

## A nested fake-clock advance rewinds time
- where: src/test-utils/fake-clock.ts:69 (FakeClock.advance)
- scenario: Set a timer at 10 whose callback calls advance(100), then call advance(20) from the test. The nested call reaches 110 and can fire timers due there, but the outer call sets now() back to 20. Once timers have fired through 110, subsequent calls should see time at least 110.
- evidence: read
- severity: low
- size: function
- cause: outer advance unconditionally restores its earlier target
- confidence: sure

## The fake clock rejects a finite batch of timers that advances normally
- where: src/test-utils/fake-clock.ts:60 (FakeClock.advance)
- scenario: Use the recurring-callback pattern from fake-clock.test.ts with a 1 ms delay and a counter that stops scheduling after 10,001 ticks. advance(10_001) throws before the last tick, even though time advanced on every callback and the queue would have emptied.
- evidence: read
- severity: low
- size: function
- cause: runaway guard counts all fires regardless of time progress
- confidence: sure

## The exact-fit packing check passes when an item disappears
- where: src/test-utils/pack-contract.ts:125 (describePackContract)
- scenario: A packing regression skips the sixth 100/6-wide item when the remaining width rounds down, leaves the other five at y=0, and returns no overflow. The exact-fit check passes because it only checks the distinct y coordinates and overflow. It should require all six items to occupy that row.
- evidence: read
- severity: medium
- size: line
- cause: exact-fit assertion never checks which items were placed
- confidence: sure

## The default-order packing check accepts the same wrong order twice
- where: src/test-utils/pack-contract.ts:180 (describePackContract)
- scenario: A packer reverses the result map under both omitted sort and explicit sort none while keeping the same rects. Both results still compare equal, and other clauses that explicitly check map key order use sorted or bounded options. The default-order check should compare each result's keys to the input order.
- evidence: read
- severity: low
- size: function
- cause: equality between modes substitutes for an expected order
- confidence: sure

## The bounded packing check accepts rectangles outside the top or left edge
- where: src/test-utils/pack-contract.ts:195 (describePackContract)
- scenario: On the assorted bounded fixture, a regression shifts all placements 10 pixels left. The pairwise distances and right and bottom edges pass, and the packer can still report no overflow. The test named for containment should also reject negative x and y.
- evidence: read
- severity: low
- size: line
- cause: containment assertion only checks far edges
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 15 findings, files read: 4 -->
