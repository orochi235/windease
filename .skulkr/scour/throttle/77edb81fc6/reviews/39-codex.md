## A delayed long-timer chunk pushes back the final deadline
- where: src/throttle/clock.ts:22 (LongTimer constructor)
- scenario: Schedule an exported systemClock timer for the host limit plus one minute, as supported by the long-timer path. If the event loop resumes two minutes after the first chunk was due and the monotonic clock has advanced throughout, the first callback still arms another full minute. The deadline has already passed and the callback should be due on resume.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed remaining delay instead of an absolute deadline
- confidence: sure

## A structural move backdates the opening of an active dwell gate
- where: src/throttle/publisher/gate.ts:104 (eligibleAt)
- scenario: With a 200 ms notify window and 300 ms lifecycle dwell, first flush two visible containers and a visible pane. At t=0 hide the pane and set metadata on both containers. At t=50 move the hidden pane between them. The move links all three existing episodes and bypasses dwell. Before the move the pane's gate was closed until t=300. After the move getPending reports eligibleAt=0 because all three entries return their original since. The effective gate only opened at t=50. The notify window still holds publication in both cases.
- evidence: read
- severity: low
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts
- size: design
- cause: bypass state stores no opening time
- confidence: sure

## Files read

src/throttle/clock.ts
src/throttle/index.ts
src/throttle/payloads.ts
src/throttle/policy.ts
src/throttle/publisher/Publisher.ts
src/throttle/publisher/drain.ts
src/throttle/publisher/flush.ts
src/throttle/publisher/gate.ts
src/throttle/publisher/globals.ts
src/throttle/publisher/mark.ts
src/throttle/publisher/state.ts

<!-- done: 2 findings, files read: 11 -->
