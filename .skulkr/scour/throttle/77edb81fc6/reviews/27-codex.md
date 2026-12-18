## A linked wave can publish a cycle even though every move in truth was legal
- where: src/throttle/publisher/globals.ts:104 (pendingParentsOf)
- scenario: Start with sibling containers A and B under R, a chain A → U → T → X, and V under B, all published. In one clock tick move T to a separate container Z, then A under V, then B under X. These are legal in truth. The last two moves share R and form one structural group. With stagger batch 1 and A registered before T, that group can publish first. Neither new membership closes a cycle against the old projection by itself, so the dependency check misses T. Installing both produces A → U → T → X → B → V → A in the published tree until T publishes. A published ancestor walk can hang, and a subsequent pending move can hang in the publisher's own ancestor walk.
- evidence: read
- severity: high
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: dependencies checked against individual edges of the old tree
- confidence: sure

## Replacing a root from a published listener leaves it at its old position in the active wave
- where: src/throttle/publisher/flush.ts:164 (publishWave)
- scenario: With a fixed-tick clock, notifyMs 10 and stagger batch 2, publish roots A, B and C, then mark all three dirty in one tick. In A's throttle.published listener, unregister B and register a replacement root with the same ID. The pending B episode keeps its since, but its registration rank is now after C. The sorted array still visits B first, so the wave publishes A and replacement B and defers C. With the documented registration-order tie break, C should get the second slot.
- evidence: read
- severity: low
- fix: src/throttle/publisher/mark.ts
- size: function
- cause: cached wave order uses a registration rank that can change during delivery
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
