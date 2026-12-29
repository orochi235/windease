## An episode that becomes eligible during a full stagger wave can publish without the stagger interval
- where: src/throttle/publisher/flush.ts:305 (publishWave)
- scenario: Configure notifyMs 10, lifecycle dwell 300, and stagger batch 1 with ms 40. Start with published mounted containers S and T and a visible pane B under S. Show both containers, hide B, and edit the metadata of an independent node A in the same notify window. When A publishes at 10 ms, move B to T in A's throttle.published listener. The move links S, T, and B and bypasses their dwell. Their notify deadlines have already passed, so the group is now eligible, but all three missed the readiness snapshot. The scheduler arms another timer for immediately instead of spacing the next wave by 40 ms.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow uses a fixed wave-start readiness snapshot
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

<!-- done: 1 findings, files read: 11 -->

