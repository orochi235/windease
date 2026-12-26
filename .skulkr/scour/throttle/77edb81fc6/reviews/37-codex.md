## Long host timers add a full extra chunk after a delayed wake-up
- where: src/throttle/clock.ts:20 (LongTimer constructor)
- scenario: Arm the documented clock through the same long-delay path exercised by the host-limit test, with a delay of 30 days. If the process is suspended across the first timeout and wakes after day 30, the first callback still arms another 5.1 days of waiting. The deadline has passed, so the publication should be due on wake-up.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: decrements nominal chunks instead of recomputing against a deadline
- confidence: sure

## A publication listener can put a second group into a full stagger wave
- where: src/throttle/publisher/flush.ts:305 (publishWave)
- scenario: Use notifyMs 10, lifecycle dwell 100, and stagger { batch: 1, ms: 40 }. Edit root A and hide visible root B, which has no container. A's throttle.published listener calls ensureContainer on B at t=10. That structural write opens B's dwell gate on its existing episode. The wave has already used its one slot, but B was ineligible in readyAtStart, so scheduleNextWave gives it no stagger floor and publishes it on a second timer at t=10. B should wait for the next wave at t=50.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: overflow eligibility is captured before listeners can open a gate
- confidence: sure

## A reset can report an unsatisfied lifecycle dwell as unforced
- where: src/throttle/publisher/drain.ts:46 (reset)
- scenario: Extend the standalone reset-listener scenario exercised in src/throttle.test.ts. Begin with a dirty independent node X, then stage removal of the published focus owner A and transfer focus to the existing node B. Reset records B's focus dwell as structurally bypassed. When X's publication callback marks B with a longer lifecycle dwell, B keeps the same dirty entry but changes its governing machine to lifecycle. Reset drains B immediately with forced false even though this lifecycle gate is unsatisfied and the structural focus exception does not apply to it.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset caches a focus-only bypass by mutable entry identity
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
