## An armed stagger timer can delay unrelated updates after its overflow becomes dwell-gated
- where: src/throttle/publisher/flush.ts:89 (schedule)
- scenario: With notifyMs=10, stagger={batch:1,ms:40}, and focus dwell=500, edit B and the currently focused A so B publishes at t=10 and A is scheduled for t=50. At t=20 focus C, then edit independent D. The A/C handoff now dwells until t=520, so the old stagger floor is buried under dwell and D should publish at its t=30 notify deadline. The unconditional early return for an armed stagger timer keeps D waiting until t=50.
- evidence: read
- severity: medium
- size: function
- cause: armed stagger wakeup is treated as valid after a gate changes
- confidence: sure

## Reset reports a structurally ungated focus partner as forced
- where: src/throttle/publisher/drain.ts:51 (reset)
- scenario: Enable focus dwell, publish a focused panel A, then register and focus B before the next publication. With the structural registration still pending, A's focus dwell is bypassed by the handoff to a new record. Reset before the notify window ends. Reset copies truth's focus and lifecycle identities into the published state before publishGroup computes forced, erasing the structural handoff and causing A to report forced while an equivalent flushNow reports false.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset overwrites the published state used to classify the drain
- confidence: sure

## A throwing published observer can strand the rest of a standalone reset
- where: src/throttle/publisher/drain.ts:86 (reset)
- scenario: Extend the standalone Publisher observer-error scenario in src/throttle.test.ts to leave two unrelated episodes pending and call reset(). If the published callback for the first throws, reset exits before delivering the second published edge or notifying subscribers. The initial cancellation removed the only wakeup, so the second episode stays pending indefinitely unless another operation schedules work, even though reset already copied its truth record into the published map.
- evidence: read
- severity: medium
- size: function
- cause: reset cancels the wakeup before a drain that can exit on an observer error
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
