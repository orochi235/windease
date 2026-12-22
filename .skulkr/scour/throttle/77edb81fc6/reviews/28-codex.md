## Reset can strand pending episodes when a publisher callback throws
- where: src/throttle/publisher/drain.ts:86 (reset)
- scenario: Use the standalone Publisher with two independent pending records and an onPublished callback that throws for the first record. Catch the reset() error. Reset has already canceled the timer and copied truth into the published view, but the second dirty entry remains pending indefinitely in the absence of another write, with no closing edge. Both entries should settle, or the remaining episode should stay scheduled.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/state.ts, src/throttle/publisher/flush.ts
- size: function
- cause: reset cancels scheduling before invoking callbacks without a recovery path
- confidence: sure

## Bulk root deletion rescans the full root projection for every removed root
- where: src/throttle/publisher/flush.ts:323 (publishGroup)
- scenario: Register and publish a large collection of independent roots, then remove them in one transaction and call flushNow(). Each root deletion forms a separate publication group, and publishGlobals walks the remaining published roots and rebuilds the root list for each group. Clearing a workspace takes quadratic synchronous work even with no throttle event listeners, where the root projection could be maintained incrementally.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts, src/throttle/publisher/state.ts
- size: design
- cause: each deletion rebuilds a shrinking global projection
- confidence: sure

## Reset loses the structural bypass when reporting a focus handoff
- where: src/throttle/publisher/drain.ts:62 (reset)
- scenario: In the standalone Publisher, publish focused A and unfocused B. Delete A and focus B in one commit with a structural bypass on A, focus dwell on B, and an outstanding notify window. Before that window ends, flushNow() reports B with forced false because the removal opened the focus gate. Reset on the same pending state reports forced true because it replaces the published focus owner and lifecycle references before calculating forced. Both drains should report that B had no remaining dwell gate.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts, src/throttle/publisher/gate.ts
- size: function
- cause: the reset overwrites the baseline used to detect structural focus bypass
- confidence: sure

## The default clock passes overlong delays straight to setTimeout
- where: src/throttle/clock.ts:23 (systemClock.setTimeout)
- scenario: Configure a long dwell as a 30-day hold on the default clock in Node, leaving maxWaitMs at its default. Once the first flush reaches the dwell gate, the scheduler hands Node a delay above its signed 32-bit timer limit. Node schedules it after 1 ms, so the publisher repeatedly wakes and rearms while the dwell is still closed. Long holds should wait in supported timer increments without spinning.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: host timer limit is lower than the accepted policy limit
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
<!-- done: 4 findings, files read: 11 -->
