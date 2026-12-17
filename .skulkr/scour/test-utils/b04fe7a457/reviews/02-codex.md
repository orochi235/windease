## Concurrent tests capture each other's traces
- where: src/test-utils/capture-trace.ts:36 (refreshCapture)
- scenario: Two Vitest concurrent tests capture `dnd`. The first awaits a promise, the second starts its capture, and the first resumes and traces a drop. The second test records the drop and the first misses it. Each capture should collect traces from its own test.
- evidence: read
- severity: medium
- fix: src/trace.ts if the sink needs to resolve the current test's capture
- size: design
- cause: module-global latest capture used for all tests
- confidence: sure

## Drop fixtures reuse occupied wrapper IDs
- where: src/test-utils/drop-outcome.ts:26 (planOf)
- scenario: Commit two split drops into different containers in one store, each requiring a new wrapper and omitting `preview.split.wrapperId`. The first creates `split-1` and the second asks the store to create it again, so it fails. The engine and hand-preview path choose the next free split ID. The same collision applies to the default `stack-1` when two split drops wrap their source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed default wrapper IDs bypass the planner's free-ID maker
- confidence: sure

## Fixture affordance dispatch lets gestures through an arrange lock
- where: src/test-utils/dispatch-strategy-affordance.ts:15 (dispatchStrategyAffordance)
- scenario: Dispatch a strip resize against valid pane geometry with `lock.arrange` set on the strip parent and the panes unlocked. The helper runs the hook and applies the size proposals. The host refuses before calling the hook, as required by the affordance lock rule. A fixture can therefore report that a locked seam moved.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no parent arrange check before strategy dispatch
- confidence: sure

## Pack contract misses mutations of strategy options shared by test cases
- where: src/test-utils/pack-contract.ts:106 (describePackContract)
- scenario: A packer clamps or normalizes `options.gap` in place on a call made with the bounded-bin fixture. The helper only clones items and container and only checks items for mutation. It passes the same bounded options object to later cases, which can then run with a different gap depending on which case ran first. Layout is required to treat options as input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared options forwarded without isolation or a mutation assertion
- confidence: sure

## Rotation contract accepts placements in the wrong result order
- where: src/test-utils/pack-contract.ts:303 (describePackContract)
- scenario: A column or skyline packer returns rotated placements in geometry traversal order while preserving input order when rotation is off. The rotation checks on the forty-box fixture verify count, per-ID geometry and channels, overlap, and repeatability, so they accept the reordered map. The only rotation check on placement keys in order uses two boxes that naturally stay in order. The documented input-order guarantee applies to rotated results too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rotation fixture checks placement count in place of ordered IDs
- confidence: sure

## A finite batch of newly scheduled timers trips the runaway guard
- where: src/test-utils/fake-clock.ts:83 (FakeClock.advance)
- scenario: A timer schedules a batch of 10,001 independent zero-delay callbacks, the same batch size already used by the fake clock's independent-timers test. One advance runs 10,000 of them, throws a runaway error, and leaves the final callback pending. Every callback in the batch finishes without scheduling another timer, so the batch should drain.
- evidence: read
- severity: low
- fix:
- size: function
- cause: all timers created during an advance count as recursive rescheduling
- confidence: sure

## Store-state snapshots miss whether the next tab registration activates
- where: src/test-utils/store-state.ts:24 (captureStoreState)
- scenario: Capture a store just after registering a stack with `show: 'dropped'`, then capture again after its initial population microtask closes. The captures compare equal if nothing else happened, yet registering a tab in the first state preserves the active tab and registering it in the second activates the new tab. A rollback comparison can also miss losing the population window early.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: capture omits the container population-window map
- confidence: sure

## Commit fixture moves a cell-locked drag source within its grid
- where: src/test-utils/drop-outcome.ts:42 (commitDrop)
- scenario: A grid child has `lock.move` and an existing cell. Commit a preview targeting a different cell in the same grid. The helper patches the child to the new cell, since that apply path calls `patchPlacement` and does not pass through `moveNode`. Releasing a real drag refuses the same source in `siteFor`. This makes a fixture advertised as committing like a release accept a forbidden move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit helper calls the unchecked apply stage directly
- confidence: sure

## A trial with an explicit source wrapper cannot be replayed by the commit helper
- where: src/test-utils/drop-outcome.ts:42 (commitDrop)
- scenario: Trial a split into a parent configured with `drop.wrap`, passing a fresh custom `sourceWrapperId` to `withDropOutcome`. The returned preview's reader contains the custom wrapper. Give that preview to `commitDrop` and it replans with the default source wrapper ID because the commit helper has no matching parameter and does not recover the ID from the preview. The committed and previewed trees disagree on which container holds the source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview and commit expose different source-wrapper naming inputs
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts
<!-- done: 9 findings, files read: 7 -->
