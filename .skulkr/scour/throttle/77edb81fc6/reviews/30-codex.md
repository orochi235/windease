## Reset strands later pending episodes when an observer throws
- where: src/throttle/publisher/drain.ts:86 (reset)
- scenario: A standalone Publisher has two independent pending nodes under a 32 ms notify window, and its published callback throws for the first node. Reset cancels the timer and copies both nodes into the published map, then the first callback aborts the drain. The second node stays pending with no timer, its published edge never arrives without another operation, and reset skips subscriber notification.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/drain.ts
- size: function
- cause: drain cleanup and notification are skipped on observer failure
- confidence: sure

## Reset misreports a structural focus handoff as forced
- where: src/throttle/publisher/drain.ts:62 (reset)
- scenario: With focus dwell enabled, unregister the published focused pane so another pane takes focus, then reset before the notify window opens. The removal opens the replacement pane's focus gate in an ordinary flush. Reset overwrites the published focus and lifecycle identities before computing the same episode's forced flag, so the replacement is reported forced even though the structural handoff had opened its gate.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset loses the prepublication focus handoff before measuring dwell
- confidence: sure

## A group still waiting for dwell can acquire an overflow delay
- where: src/throttle/publisher/flush.ts:169 (publishWave)
- scenario: Use notifyMs 10, lifecycle dwell 20, and stagger batch 1 with spacing 40. Starting from a published hidden container with a shown child, edit an independent node, show the container, and focus that child in the same clock tick. At t=10 the independent edit fills the batch. The focus record is individually ready, but its group must wait for the container's lifecycle dwell. The per-record overflow check pushes the whole group to t=50 even though no eligible group overflowed, so the container and focus miss their t=20 publication.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: overflow readiness checks individual entries instead of publishable groups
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
