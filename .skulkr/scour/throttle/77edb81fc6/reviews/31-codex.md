## An armed stagger timer delays unrelated updates after its overflow starts dwelling
- where: src/throttle/publisher/flush.ts:89 (schedule)
- scenario: With a 10 ms notify window, a 40 ms stagger interval, batch 1 and 500 ms focus dwell, edit two visible panels, with the focused panel second in publication order. At t=10 the first edit publishes and the focused panel is scheduled for t=50. At t=20 focus a third panel and edit a fourth. The old overflow now has to wait for the focus handoff, but the fourth panel still waits until t=50 because schedule keeps the old stagger timer unconditionally. Its own notify window ends at t=30, and the stagger floor is now buried under a later dwell, the same condition scheduleNextWave treats as insufficient to hold unrelated work.
- evidence: read
- severity: medium
- size: function
- cause: armed stagger timers are retained after their readiness assumptions change
- confidence: sure

## A new focus episode can report a gate opening before it began
- where: src/throttle/publisher/gate.ts:107 (eligibleAt)
- scenario: Configure notifyMs: 1000, focus dwell: 100 and maxWaitMs: 400. With A initially published as focused, focus B at t=0, then focus a previously clean C at t=500 while the notify window still holds the handoff. C's pending episode reports since: 500 and eligibleAt: 400. The expired handoff cap should let C through immediately when it joins, but its gate cannot have opened before that episode existed.
- evidence: read
- severity: low
- size: line
- cause: the shared focus deadline is used without a lower bound at the episode start
- confidence: sure

## A publication callback that throws during a standalone reset strands pending episodes
- where: src/throttle/publisher/drain.ts:86 (reset)
- scenario: Use the standalone Publisher constructor as in src/throttle.test.ts, with two independent pending records and an onPublished callback that throws for the first. Catch the exception from reset(). Its initial resync has installed both truth records, but the second still reports pending, its matching published edge never arrives, and the subscriber is never notified. The original timer was canceled at entry, so advancing the clock cannot complete the reset. The callback failure should propagate after the remaining episodes and subscriber notification have been handled.
- evidence: read
- severity: low
- size: function
- cause: the reset loop exits on a callback error after canceling its only wakeup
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
