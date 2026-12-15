## A float can throw after it has already changed the pane size and destination state
- where: src/tear.ts:189 (floatNode)
- scenario: Float a tab with a requested size into a floating container whose `container.stateChanged` listener locks the destination against arrivals. The listener runs during the float's state write, then `moveNode` rejects the new lock. The tab stays in its stack with the floated preferred size and the destination retains a position for a child it never received. A refused float should leave neither write behind.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: design
- cause: metadata publishes before structural move validation finishes
- confidence: sure

## A dock can throw from source cleanup after the tab has moved
- where: src/tear.ts:108 (prepareRelease)
- scenario: A custom float strategy's release hook validates its state, as in the incompatible-state case in `src/tear.test.ts`. A synchronous `node.moved` listener writes incompatible source state during docking. The preflight release succeeds on the original state, but the second release throws after the move and metadata cleanup. An incompatible release should be detected before committing the dock.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: design
- cause: fallible release hook reruns after the move commits
- confidence: sure

## Release skips a position added during departure when the initial release was a no-op
- where: src/tear.ts:92 (prepareRelease)
- scenario: Dock a floating child with no saved position yet. A synchronous departure observer persists a source state that includes the child's position, such as when publishing a just-completed position update. The initial release returns its input because there was no entry, so the source keeps the new entry after the child leaves. Release should check the surviving source state even when the initial cleanup had nothing to remove.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: function
- cause: initial no-op disables post-move state reconciliation
- confidence: sure

## A float transfer reuses the previous parent's hook after a listener reparents the tab
- where: src/tear.ts:187 (floatNode)
- scenario: Start a transfer from desktop A to floating C with `from` set to A's desktop strategy. A `transaction.begin` listener first floats the same tab into floating B. The outer call notices the new source but prepares cleanup for B using A's desktop hook. The transfer to C succeeds and leaves B's saved position behind. Revalidation should reject the changed source or use the actual source strategy.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: source identity can change while the source hook stays fixed
- confidence: sure

## Dock revalidation misses source state changes made before the move
- where: src/tear.ts:387 (prepareDock)
- scenario: Install a `transaction.begin` listener that changes a floating source container's state without editing the departing tab record. A custom release that rejects the replacement state passes preflight on the old state. Recheck keeps the original plan, then release throws after the tab moves. The source state available at recheck should be validated before the move.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: dock plan invalidation tracks the child but omits source state
- confidence: sure

## Floating builds initial strategy state without the caller's measured items
- where: src/tear.ts:212 (floatPlacementFor)
- scenario: In a fresh custom floating container, seed strategy state from sibling natural widths, then use that state to choose a non-overlapping float position. The caller supplies measured siblings through `FloatInput.items`. The placement hook receives those measurements, but the initial state was built from bare store items and uses the wrong positions. A host laying out the same siblings passes their measured items to the seed.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: float placement and state seeding use different item projections
- confidence: sure

## Concurrent tests send each other's trace lines to the last capture
- where: src/test-utils/capture-trace.ts:42 (refreshCapture)
- scenario: Two Vitest concurrent tests each call `captureTrace('store')` and await work. If the first resumes while the second capture is active, its store trace lands in the second capture. Each test's assertions should see its own trace lines.
- evidence: read
- severity: medium
- fix: src/trace.ts
- size: design
- cause: a module-wide sink selects a capture without test context
- confidence: sure

## Stopping the last trace capture discards a previously installed sink
- where: src/test-utils/capture-trace.ts:51 (refreshCapture)
- scenario: A trace integration test installs a sink with `setTraceSink` and uses `captureTrace` for one portion of the test. Once that capture stops, tracing resumes with the saved categories but sends output to the console instead of the original sink. Stopping the capture should restore both parts of the previous configuration.
- evidence: read
- severity: low
- fix: src/trace.ts
- size: function
- cause: configuration snapshot saves categories only
- confidence: sure

## The packing contract's boundary assertions share the tested comparison
- where: src/test-utils/pack-contract.ts:31 (apart)
- scenario: A regression to the shared `fitsWithin` comparison allows a one-pixel shortfall. Packers that use it to admit boxes past the right or bottom edge then pass that same helper in the contract's containment checks. The assertions should enforce the edge and gap tolerances independently so a faulty comparison fails the suite.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: function
- cause: contract oracle uses the production fit predicate
- confidence: sure

## Rotation contract accepts a box reported as both placed and unplaced
- where: src/test-utils/pack-contract.ts:283 (describePackContract)
- scenario: A rotation pass that retries a box upright and succeeds leaves its earlier rejection in `unplaced`. The rotated assorted-box result can contain all expected rectangles, valid channels, and the extra rejected ID while passing the rotation group. A successful placement must be absent from `unplaced`.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: line
- cause: rotation assertions omit the placed/unplaced partition
- confidence: sure

## A locked floating source keeps the saved corner after a successful dock
- where: src/tear.ts:86 (prepareRelease)
- scenario: In a headless store with no ContainerHost, float a tab, set `lock.arrange` on the floating parent, then dock the tab into a stack. The move is permitted and the placement keys are cleared, but the former parent's state retains the tab's saved corner indefinitely. Repeating this with different tabs accumulates departed children in the state. A successful dock should release the corner while respecting the source lock.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: design
- cause: source arrangement lock silently suppresses departure cleanup
- confidence: sure

## The fake clock reports an already queued batch as a runaway loop
- where: src/test-utils/fake-clock.ts:78 (advance)
- scenario: Schedule 10,001 independent callbacks for the same tick and advance to that tick. Every callback is already pending before advance starts and none schedules another callback. The clock throws with one timer still pending even though the whole finite batch is due and the API promises to fire it. The runaway guard should distinguish a batch already queued from callbacks continually queuing more work at the same time.
- evidence: read
- severity: low
- fix: src/test-utils/fake-clock.ts
- size: function
- cause: the guard counts all same-time callbacks as possible rearming
- confidence: sure

## The packing contract permits a sort to mutate the caller's item order
- where: src/test-utils/pack-contract.ts:373 (describePackContract)
- scenario: A packer snapshots the input order for its result and then sorts the passed array in place. The sort cases can see all the correct placements in the original output order, and repeated calls can return equivalent layouts once the array is sorted. The helper never verifies that the caller's items retain their order, even though strategy layout is pure.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: function
- cause: sort cases check results without checking input preservation
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 13 findings, files read: 4 -->
