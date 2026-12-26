## A publication listener can open a second stagger wave at the same deadline
- where: src/throttle/publisher/flush.ts:305 (publishWave)
- scenario: With notifyMs 10, lifecycle dwell 500, and stagger { batch: 1, ms: 40 }, start with two published roots. Hide one and edit the other's metadata in the same notify window. When the metadata edit publishes at 10 ms, unregister the hidden root from its throttle.published listener. The existing hide episode keeps its original notify deadline and gains structural bypass. Because it was dwelling at wave start, it gets no stagger deadline and a zero-delay timer can publish the deletion in the same clock tick despite the exhausted batch.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: overflow eligibility is captured only before listeners run
- confidence: sure

## A throwing publication callback interrupts an explicit flush of independent records
- where: src/throttle/publisher/flush.ts:284 (publishWave)
- scenario: Use the standalone Publisher with a FakeClock and notifyMs 32, as in src/throttle.test.ts. Stage edits to two already-published independent nodes. If onPublished throws for the first, flushNow installs that record and exits the wave before installing the second. A caller that catches the observer error still reads the stale second record and has to wait for another timer or flush, even though the explicit drain promised to publish everything synchronously.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: observer errors exit the wave loop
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
