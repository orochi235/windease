## An explicit split wrapper can collide with the fixture's generated source wrapper
- where: src/test-utils/drop-outcome.ts:28 (planOf)
- scenario: Use the source-wrapping split fixture from src/dnd/structuralDrop.test.ts with an explicit split.wrapperId of stack-1 in a store where that ID is free and no sourceWrapperId override. Both makers now return stack-1, so the fixture attempts to create two wrappers with the same ID and refuses a valid drop. tryHandPreview reserves the explicit split ID by skipping it when allocating the source wrapper.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent wrapper ID allocation
- confidence: sure

## A timer that advances before requeuing itself can hang FakeClock
- where: src/test-utils/fake-clock.ts:70 (FakeClock.advance)
- scenario: Combine the reentrant and self-rescheduling patterns in fake-clock.test.ts: a callback calls clock.advance(1) and then schedules itself with delay 0. An outer advance(0) never returns. Every nested call returns before the next callback is scheduled, so depth never exceeds two. Each iteration moves the effective outer deadline forward by 1 and resets the same-time counter. A runaway callback should produce a diagnostic instead of hanging the test.
- evidence: read
- severity: low
- fix:
- size: function
- cause: moving deadline evades both runaway guards
- confidence: sure

## An atomic fixture callback can bypass a resize lock acquired before the write
- where: src/test-utils/dispatch-strategy-affordance.ts:83 (dispatch)
- scenario: In the two-pane atomic dispatch fixture from dispatch-strategy-affordance.test.ts, have the atomic callback call store.setLock(right, { resize: true }) before calling write(). Both sizes pass validation while unlocked, then the right pane shrinks from 100 to 80 under the new lock. The forced write uses stale validation. The fixture should refuse the resize batch when the lock no longer permits it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize permissions checked before atomic callback
- confidence: sure

## The sort-none equivalence check can compare a layout to itself
- where: src/test-utils/pack-contract.ts:231 (describePackContract)
- scenario: A candidate packer reuses its result object and placements map between calls. Its default ordering produces short, tall, mid as expected, but explicit sort: 'none' produces tall, mid, short. The reading-order check runs before the second call. That call then overwrites the expected result, and both the deep equality and map-order assertions compare the same overwritten layout. Snapshot the default result before calling the explicit option, as the neighboring scroll equivalence check does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: expected layout aliases the next result
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts

<!-- done: 4 findings, files read: 7 -->
