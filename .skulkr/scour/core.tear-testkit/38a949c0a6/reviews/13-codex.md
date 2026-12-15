## Concurrent tests can capture one another's traces
- where: src/test-utils/capture-trace.ts:41 (refreshCapture)
- scenario: Two concurrent Vitest tests start captures for the same category and await work. When the first test resumes while the second capture is active, its trace is appended to the second test's lines and missing from its own. Each test should collect the traces emitted by its own work.
- evidence: read
- severity: medium
- fix: src/trace.ts
- size: design
- cause: global capture ownership across asynchronous tests
- confidence: sure

## A float can change a tab's size and destination state before its move is refused
- where: src/tear.ts:189 (floatNode)
- scenario: Tear a tab with an explicit size into an unlocked floating parent. A synchronous node.hintsChanged listener locks the tab's move axis, for example to keep the newly sized pane in place. floatNode has already written the size, then writes the destination's float state. moveNode checks the new lock and throws. The tab stays in its stack with the floated size and the destination keeps an entry for a child that never arrived.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/options.ts
- size: design
- cause: float metadata writes precede final move validation
- confidence: sure

## Docking can throw from a release hook after the tab has already moved
- where: src/tear.ts:108 (prepareRelease)
- scenario: A custom floating strategy validates the state shape in its pure release hook, as the incompatible-state strategy in tear.test.ts illustrates. The first release succeeds. A synchronous node.moved listener updates the source state to a different shape, as source-state listeners are allowed to do. prepareRelease calls the hook again with the new state, which can throw after dockNode has moved the tab and patched its metadata. The failed dock should leave the source membership intact.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: release hook is rerun after the irreversible move
- confidence: sure

## Docking leaves stale floating positions in arrange-locked sources
- where: src/tear.ts:86 (prepareRelease)
- scenario: Use the documented imperative float and dock helpers without a ContainerHost. Float a child in a floating container, lock the container's arrange axis while leaving dragOut enabled, then dock the child into a stack. The move succeeds but the departing child's position stays in the source's at map. This retains the departed ID in live state and snapshots. A successful dock should release the departed child from the source strategy state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: departure bookkeeping is skipped under arrange lock
- confidence: sure

## Dock revalidation can run the old strategy's release hook on the replacement strategy's state
- where: src/tear.ts:387 (prepareDock)
- scenario: A transaction.begin listener switches a floating source to a strip, installs strip state and updates the tab's hints. The tab keeps its ID and parent, so recheck accepts it and replans using the original floating strategy. The built-in floating release reads the strip state's missing at map and throws. The dock should detect the strategy swap before running a hook against its replacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dock rechecks the child record but never revalidates the source strategy
- confidence: sure

## An explicit float size discards a custom hook's size placement
- where: src/tear.ts:273 (floatPlacementFor)
- scenario: A custom floating strategy stores window dimensions in placement.size and returns that key from its float hook, like the custom strategy exercised in tear.test.ts. The hook works when calling floatNode with only at. Calling the same strategy with an explicit tear size replaces the returned size with undefined, so a layout relying on the hook's placement loses the dimensions it needs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the explicit-size override deletes placement returned by the destination hook
- confidence: sure

## Float replanning cleans up the wrong source after a begin listener moves the tab
- where: src/tear.ts:187 (floatNode)
- scenario: A caller floats a desktop child into a floating container and supplies desktop as from. A transaction.begin listener moves the child into a different floating container and gives it a saved corner there. floatNode replans using that new parent but keeps the desktop hook, so without a ContainerHost the new source keeps the corner for the departed tab. Replanning should verify the source before applying the original strategy's cleanup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source strategy is held across a change of source parent
- confidence: sure

## Float state can be seeded differently from ordinary layout state
- where: src/tear.ts:37 (containerStateFor)
- scenario: A custom floating strategy seeds state from the widths of collapsed groups. The store's collapse policy gives an empty visible group an extent of 24. ContainerHost passes that collapse extent into initialState, but floatNode's default seeding passes a bare item with no collapse field. On the first float into an unseeded container, place receives different state and can persist the wrong layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seed items omit collapse policy projection
- confidence: sure

## The fake clock rejects a finite batch of independent timers as a runaway
- where: src/test-utils/fake-clock.ts:78 (advance)
- scenario: A stress test schedules 10,001 independent callbacks for the same millisecond, with no callback scheduling further work. advance fires 10,000 and throws with one still due. The documented due-window behavior should drain this finite batch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the runaway guard counts pre-existing and recursively scheduled timers alike
- confidence: sure

## The sort-list contract accepts an incorrect order after the first box
- where: src/test-utils/pack-contract.ts:433 (describePackContract)
- scenario: Given the fixture's three equal-height boxes, a strategy puts wide first and leaves narrow before mid. Its sort-list assertion passes even though width descending requires wide, mid, narrow. Checking the position of the winner alone misses partial application of the secondary key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the assertion checks only the first item in the tie
- confidence: sure

## The rotation contract accepts placements crossing the left edge
- where: src/test-utils/pack-contract.ts:303 (describePackContract)
- scenario: With rotate enabled, a packer offsets the separate assorted-box layout to the left so some boxes have negative x. The offset preserves box dimensions, gaps and rotation channels. The test named for keeping every box inside the width passes because it checks only the right edge.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the rotated width assertion omits the lower bound
- confidence: sure

## The pack contract uses the production fit predicate to judge its results
- where: src/test-utils/pack-contract.ts:31 (apart)
- scenario: A regression lets fitsWithin admit up to one pixel past the limit. A packer using that predicate can place a box a fraction of a pixel past the right edge or use less than the configured gap. The contract uses the same predicate on those coordinates and accepts the violation. Its geometric assertions should independently enforce the intended tolerance.
- evidence: read
- severity: low
- fix:
- size: function
- cause: assertions share the production fit decision
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 12 findings, files read: 4 -->

