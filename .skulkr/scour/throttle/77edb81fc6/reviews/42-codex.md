## A throwing publication observer interrupts a synchronous drain
- where: src/throttle/publisher/flush.ts:283 (publishWave)
- scenario: Use the standalone Publisher with a notify window and two already-published records, then dirty the records independently. If onPublished throws for the first record during flushNow(), the first record installs, but the second stays stale and pending until a scheduled callback. The synchronous drain should install both and deliver both episode edges before propagating the error.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Observer failure escapes the wave loop
- confidence: sure

## Bypassing focus dwell also releases an independent lifecycle dwell
- where: src/throttle/publisher/gate.ts:75 (bypassesDwell)
- scenario: Configure notifyMs: 10 and dwell: { focus: 500, lifecycle: 100 }. Start with a published visible focused node A. In one transaction register and show a separate focus-capable root B, focus B, and hide A. A's blur and hide are summarized as one focus gate because focus has the longer dwell. B's registration bypasses that entire gate and publishes A hidden at 10 ms. The structural handoff waives A's focus dwell, so A's separate lifecycle dwell should still hold the group until 100 ms.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts
- size: design
- cause: One machine tag represents multiple active gates
- confidence: sure

## Reset can label a restarted focus dwell as unforced
- where: src/throttle/publisher/drain.ts:57 (reset)
- scenario: In the standalone Publisher, start from published focus A, dirty an unrelated existing record first, then register and focus B, leaving A's blur pending under focus dwell. Call reset() and have the unrelated record's onPublished callback focus A again. Reset already copied B's registration into the projection, so the new B-to-A handoff no longer has a structural focus bypass. Reset drains A before its restarted dwell expires, but reports forced: false because it saved A's episode in the bypass set for the old handoff.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: Reset retains a bypass across a reentrant transition
- confidence: sure

## A delayed host callback pushes back a long timer's deadline
- where: src/throttle/clock.ts:21 (LongTimer)
- scenario: Schedule systemClock.setTimeout for the host limit plus one day in an application that suspends and resumes its process. If the first chunk's callback runs two days late while the monotonic clock continues to advance, it still schedules another full day. The requested deadline has already passed and the callback should run on resumption.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Chunking subtracts nominal delay instead of elapsed time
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
