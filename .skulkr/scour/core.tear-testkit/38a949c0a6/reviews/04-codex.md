## Floating a child out of a mounted strategy can undo its departure cleanup
- where: src/tear.ts:184 (floatNode)
- scenario: Transfer a floating child between parents with `from` supplied. For a mounted `floatingStrategy(inner)`, its `depart` runs during `moveNode` and can clean both the outer position and the inner strategy's state. The precomputed `release` only cleaned the outer position. Writing it after the move restores the old inner state, so cleanup depends on which API initiated the move.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: stale source state written after departure
- confidence: sure

## Docking can throw from the release hook after committing the move
- where: src/tear.ts:237 (dockNode)
- scenario: A custom floating strategy validates its state in `release` and clears position records there. Its mounted `depart` clears the position table when the last floating child leaves. The preflight release succeeds on the original table, but the second release receives the already-departed state and can throw. The node has already moved and its placement and hints have already changed, with no rollback.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: second release computed after mutation
- confidence: sure

## Docking overwrites a desktop resize with the pre-tear placement size
- where: src/tear.ts:216 (dockNode)
- scenario: Tear a panel with a fixed 240px placement width into a desktop, then resize the floating panel with its desktop resize handle and dock it. The handle writes a new `placement.size`. Docking unconditionally restores the old fixed width and discards the newer placement size, even though the restore should only fill the size slot that the tear cleared.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: line
- cause: unconditional placement size restoration
- confidence: sure

## A second float keeps the original fixed size after replacing a newer resize
- where: src/tear.ts:158 (floatNode)
- scenario: Float a panel that had a fixed width, resize it in the desktop, then float it again with an explicit size. The second float clears the desktop resize but records the original fixed width in preference to the size it just replaced. The next dock gives back the original width, losing the intervening resize.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: line
- cause: stale saved size takes precedence over the live size
- confidence: sure

## A transfer leaves source float keys behind after the next dock
- where: src/tear.ts:166 (floatNode)
- scenario: Float a panel into a desktop, transfer it to a floating strategy with `from: desktop`, and dock it into a stack with `from: floating`. The transfer leaves desktop's `x` and `y` in placement and docking only clears `floating`. Moving the tab normally into a desktop later can resurrect its obsolete coordinates. A transfer with the source strategy supplied should retire its source-only float keys.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: transfer releases state only
- confidence: sure

## A destination landing hook sees the old floating placement and size
- where: src/tear.ts:224 (dockNode)
- scenario: Dock a panel with a temporary tear size into a stack wrapper whose mounted `land` hook initializes per-tab state from the arriving item's preferred size. The hook fires as `moveNode` settles and reads the tear size and float placement. Docking restores the normal size and strips the float keys afterward, leaving the initialized state based on the wrong values.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/move/move-node.ts
- size: design
- cause: dock cleanup follows synchronous arrival
- confidence: sure

## Concurrent tests collect each other's traces
- where: src/test-utils/capture-trace.ts:25 (captureLog)
- scenario: Two Vitest `test.concurrent` cases start captures and await work. If the first resumes while the second capture is active, its traces go into the second case's lines for shared categories, or are filtered out for different categories. Each test's assertions depend on scheduling.
- evidence: read
- severity: medium
- fix: src/test-utils/capture-trace.ts
- size: design
- cause: process-wide capture stack has no test attribution
- confidence: sure

## A rejected cleanup registration leaves trace capture installed
- where: src/test-utils/capture-trace.ts:62 (captureTrace)
- scenario: A suite calls the helper from `beforeAll` to capture suite setup. Vitest's `onTestFinished` requires a running test and throws. The helper has already replaced `console.log`, changed trace categories and pushed a capture. The suite has no returned handle or registered cleanup to restore those globals.
- evidence: read
- severity: low
- fix: src/test-utils/capture-trace.ts
- size: function
- cause: teardown registration follows global mutation
- confidence: likely

## A nested zero-time advance bypasses the fake clock's runaway guard
- where: src/test-utils/fake-clock.ts:47 (FakeClock.advance)
- scenario: A timer callback schedules itself with delay 0, then calls `advance(0)` to drain ready work. Nested advances are supported by the existing clock tests, but each invocation starts with a fresh fire counter. The callback recurses until the JavaScript stack overflows instead of reaching the clock's same-time runaway diagnostic.
- evidence: read
- severity: low
- fix: src/test-utils/fake-clock.ts
- size: function
- cause: reentrant calls reset the fire counter
- confidence: sure

## The default-order contract only checks the first box
- where: src/test-utils/pack-contract.ts:184 (describePackContract)
- scenario: A packer under review lays out the first item correctly and reverses the rest of the queue both by default and for explicit `sort: 'none'`. The contract passes because both invocations agree and the first box remains at the origin. The clause should also establish that the rest of the fixture is placed in input order.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: line
- cause: only the first position is asserted
- confidence: sure

## Repeatability checks can compare a mutable result with itself
- where: src/test-utils/pack-contract.ts:131 (describePackContract)
- scenario: A strategy reuses one result object and its placements map on every call, clearing and refilling it with different coordinates on alternate calls. Both references see the second layout by the time the assertion runs. The ordinary, rotated and sorted repeatability checks all pass despite differing outputs.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: function
- cause: first result is not snapshotted before the second call
- confidence: sure

## The rotation contract requires a turn where the packing API makes it optional
- where: src/test-utils/pack-contract.ts:278 (describePackContract)
- scenario: Run the contract against a packer that keeps boxes upright whenever they fit and turns them when the upright orientation cannot fit, such as the over-wide and bounded-height fixtures below this clause. It satisfies the documented optional rotation behavior, but the assorted fixture fits upright and the clause insists that at least one box turn.
- evidence: read
- severity: low
- fix: src/test-utils/pack-contract.ts
- size: line
- cause: algorithm-specific turn count treated as a contract
- confidence: sure

## An arrange lock leaves departed float positions in a headless store
- where: src/tear.ts:87 (sourceRelease)
- scenario: Float a panel in a headless `floatingStrategy` source, then lock the source's arrangement while leaving drag-out enabled. Dock the panel with the source strategy supplied. The move succeeds but the panel's position remains in serialized source state. With a mounted host the same move clears the position through `depart`, which treats cleanup as structural maintenance and forces the write. Repeated departures leave stale ids in a headless store.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: structural release uses the arrangement permission
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 13 findings, files read: 4 -->
