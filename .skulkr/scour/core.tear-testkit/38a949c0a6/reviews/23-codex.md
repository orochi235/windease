## Floating overwrites destination state written by a placement observer
- where: src/tear.ts:353 (floatNode)
- scenario: Float a tab into floatingStrategy while a node.placementChanged subscriber updates another floating child's position in the destination state. The metadata callback checks for state changes before patchPlacement, then publishes the already-computed state after patchPlacement emits the event. The subscriber's position is lost. The same update made by a claiming subscriber is preserved by the earlier replan check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale state publication after synchronous placement notification
- confidence: sure

## Floating can commit onto a page selected by stale destination options
- where: src/tear.ts:331 (floatNode)
- scenario: Float into pageStrategy(desktopStrategy()) on a desktop whose current page is 2. In a claiming observer, switch the destination config from assigned to flowed mode via updateContainerConfig. The strategy installation and persisted state are unchanged, so floatNode uses the assigned-mode plan and writes placement.page even though pageFloat's flowed-mode hook would omit it. Switching back to assigned mode later can make the tab appear on that stale page.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replan keyed only by persisted state after transit
- confidence: sure

## Concurrent tests send traces to the most recently started capture
- where: src/test-utils/capture-trace.ts:35 (refreshCapture)
- scenario: Two Vitest it.concurrent cases each call captureTrace('store'), await asynchronous setup, then emit a store trace. If the first resumes while the second capture is active, the first case's trace is collected by the second. Automatic cleanup restores the stack after the fact, so neither trace assertion can rely on isolation.
- evidence: read
- severity: low
- fix:
- size: design
- cause: module-global capture stack across concurrent tests
- confidence: sure

## The affordance fixture can leave a partial batch when a placement listener locks a peer
- where: src/test-utils/dispatch-strategy-affordance.ts:14 (dispatchStrategyAffordance)
- scenario: Drive a strip seam that proposes size patches for both neighboring panes and attach a node.placementChanged listener that sets resize lock on the second pane when the first patch lands. Both pass the helper's preflight, then the second patch throws after the first commits. The production host freezes admission and completes the admitted batch through this observer sequence.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rechecking resize locks separately after the first write
- confidence: sure

## The no-rotation equivalence check can compare a reused layout result with itself
- where: src/test-utils/pack-contract.ts:373 (describePackContract)
- scenario: A candidate packer reuses its result object or placement map and produces different geometry for rotate:false and an omitted rotate option. The second call changes the first result before toEqual sees it, so the test passes despite an observable difference between the two calls. Other equivalence clauses in the same suite snapshot the first result.
- evidence: read
- severity: low
- fix:
- size: line
- cause: first result remains aliased across layout calls
- confidence: sure

## The oversized-width fixture accepts an item reported as both placed and unplaced
- where: src/test-utils/pack-contract.ts:141 (describePackContract)
- scenario: A fixed-size packer places the two ordinary boxes and the wide box as requested and also lists the wide box in unplaced. The test checks the wide rect, overflow and gap and accepts the contradictory result. The bounded-mode partition assertion uses a separate bin and does not cover the scroll-mode width overflow case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overflow fixture omits the unplaced assertion
- confidence: sure

## A finite deferred timer batch trips the runaway guard
- where: src/test-utils/fake-clock.ts:80 (FakeClock.advance)
- scenario: Use the 10,001 independent same-time timers exercised by fake-clock.test.ts, but queue the batch inside one setup timer during advance. Unlike the prequeued batch, all callbacks count against the guard and advance throws with the last timer still pending, even when none of the batch callbacks schedules any work. The documented advance contract would drain that batch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: runaway budget counts all newly scheduled callbacks as recursive work
- confidence: sure

## Files read

src/tear.ts
src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts

<!-- done: 7 findings, files read: 5 -->
