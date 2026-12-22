## A throwing publication callback strands later reset episodes
- where: src/throttle/publisher/drain.ts:86 (reset)
- scenario: Use the standalone Publisher as in src/throttle.test.ts, with a notify timer and two independent pending records. Have onPublished throw on the first record and catch the error from reset(). Reset cancels the timer and replaces the projection before the callback runs. The throw skips the rest of the drain and the subscriber notification. The second record is already in the projection but remains pending indefinitely with no matching published event unless a later operation happens to reschedule it. Reset should finish settling the episodes and notifying subscribers before propagating the observer error.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/drain.ts
- size: function
- cause: reset drain exits on the first observer error after canceling its timer
- confidence: sure

## A dwell-blocked focus handoff inherits stagger delay from a wave it could not enter
- where: src/throttle/publisher/flush.ts:164 (publishWave)
- scenario: With batch 1, stagger 100 ms, and lifecycle dwell 50 ms, start with A focused and B visible and published. Hide and show B in separate commits, then focus B and update an independent node C before the microtask runs. B still has its lifecycle dwell and A has no dwell. The A+B handoff cannot enter the first wave, which publishes C. The ready-at-start set nevertheless includes A alone, so the next-wave scheduler applies a 100 ms floor to A and thereby to B. The linked handoff first qualifies at 50 ms and should be considered for publication then, since it was ineligible when C exhausted the earlier batch.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: stagger overflow uses per-record readiness while publication uses group readiness
- confidence: sure

## Reset reports an already-bypassed focus dwell as forced
- where: src/throttle/publisher/drain.ts:53 (reset)
- scenario: Start with A focused and published. Register and show B, then focus B before the notify window closes, with a 150 ms focus dwell. The registration opens A's focus gate, as in the register handoff test in src/store.throttle.test.ts. Draining the same pending state through Publisher.reset() first overwrites the published focus owner and lifecycle identities, so publishGroup no longer sees the structural handoff and emits forced: true for A. The episode's focus gate was already open and should yield forced: false, as it does through flushNow().
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset replaces the projection used to classify the pending focus handoff before computing forced status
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

<!-- done: 3 findings, files read: 11 -->
