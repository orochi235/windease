## A drop trial can report success for a drop the fixture commit refuses
- where: src/test-utils/drop-outcome.ts:68 (withDropOutcome)
- scenario: Take the existing same-grid cell-drop fixture in src/dnd/structuralDrop.test.ts, lock the pane's move axis, and pass its request to withDropOutcome. The trial edits the cell through patchPlacement and returns an outcome because it skips siteFor. commitDrop rejects the identical request at siteFor before writing. The trial should refuse the move too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trial omits the commit's pre-drop checks
- confidence: sure

## Fixture commits bypass the destination's drop acceptance rules
- where: src/test-utils/drop-outcome.ts:49 (commitDrop)
- scenario: Show a source pane and two strip containers, set accepts: false on the destination, and commit a plain insert into that destination. siteFor accepts this non-tear insert, and the unconditional admits callback lets moveNode commit. A drag release refuses the same destination under config.accepts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional post-drop admission
- confidence: sure

## Concurrent tests can steal each other's trace capture
- where: src/test-utils/capture-trace.ts:36 (refreshCapture)
- scenario: Two Vitest concurrent tests each capture store traces and await a promise. When the first test resumes while the second capture is active, its trace is appended to the second test's lines and the first test misses it. Capture ownership should follow the test that emitted the trace.
- evidence: read
- severity: low
- fix:
- size: design
- cause: module-global capture ownership
- confidence: sure

## Direct dispatch runs an affordance whose affected pane is resize-locked
- where: src/test-utils/dispatch-strategy-affordance.ts:44 (dispatch)
- scenario: Supply a grid track seam whose affects names a resize-locked pane. The test helper calls the strategy hook anyway, so a track-size write through container config can bypass the later checks on child placement proposals. ContainerHost refuses the same seam before invoking the hook.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing pre-dispatch affects lock check
- confidence: sure

## Direct dispatch checks Warp size holds in the wrong coordinate system
- where: src/test-utils/dispatch-strategy-affordance.ts:70 (dispatch)
- scenario: Drive a warped resize affordance that proposes holding an indirectly affected, resize-locked pane at its existing base width of 100, with a Warp pass rendering it at 200. The helper compares the proposed 100 to the warped 200 and throws LockedError. ContainerHost reads the unwarped placement for the same proposal and accepts the hold.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold check uses warped placements
- confidence: sure

## FakeClock mistakes a finite batch queued by another timer for a runaway
- where: src/test-utils/fake-clock.ts:84 (advance)
- scenario: Move the independent batch of 10,001 timers from fake-clock.test.ts into a single setup timer, scheduling every batch member at delay zero. advance throws on the last batch member and leaves it pending, even though none of those callbacks reschedules anything and all are due within the window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: runaway counter classifies a whole newly queued batch as a loop
- confidence: sure

## Sorted packing tests accept placements that exceed the viewport width
- where: src/test-utils/pack-contract.ts:407 (describePackContract)
- scenario: A shelf, column, or skyline implementation regresses under sort by moving the whole sorted layout onto one row, preserving shape, requested gaps, sorted physical order, map order, and the first box at the origin. The forty-box sorted fixtures then extend past 400px, yet every sorted assertion accepts the result. Their unsorted width checks never exercise this path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sorted geometry checks omit viewport containment
- confidence: sure

## Store state snapshots miss a replaced stack population token
- where: src/test-utils/store-state.ts:28 (captureStoreState)
- scenario: Capture a show-dropped stack before its initial microtask runs. If a rollback restores the stack's population entry with a fresh token instead of the original, the captured key list stays identical. The queued microtask compares token identity and leaves the window open, so a later tab registration fails to activate the new tab. The snapshot should detect that the pending window changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapshot drops population-window identity
- confidence: sure

## Bounded justified packing can discard a usable prefix without failing the contract
- where: src/test-utils/pack-contract.ts:271 (describePackContract)
- scenario: Run the current justified suite with a regression that places only the first usable item whenever the height limit would withhold any item, and reports every remaining item as unplaced. The constrained cases check only that the first item or some prefix fits. The roomy case never takes the faulty branch. A bounded packer that preserves stream order should retain the usable prefix that fits, including later rows that fit below the first item.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounded prefix check never asserts how much fits
- confidence: likely

## Files read

src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts

<!-- done: 9 findings, files read: 7 -->

