## A group unblocked during a stagger wave loses its oldest-dirty priority
- where: src/throttle/publisher/flush.ts:246 (publishWave)
- scenario: With notifyMs 10 and a three-node stagger batch, start with X published under P and with Q and Z published. Before the first timer fires, unregister X, register Y under Q in a later tick, re-register X under Q, then edit Z. The unregister linked X and P and gave them the oldest dirty timestamp. Q and Y are linked, so the later X registration leaves the older X/P group waiting for Q. The wave publishes Q/Y, then appends the now-ready X/P group behind Z. Z takes the last slot and X/P waits another wave. Once Q/Y publishes, the older X/P group should take that slot, with permission to exceed the batch as a linked group.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: unblocked groups are appended to the already sorted worklist
- confidence: sure

## A wide registration burst repeatedly scans the full intended sibling order
- where: src/throttle/publisher/globals.ts:66 (pendingParent)
- scenario: A live data feed registers thousands of siblings under one container in a notify window, using the documented stagger batch of eight. After the first wave publishes the parent's intended order, hide the parent with a lifecycle dwell. While the parent stays dirty and its children keep staggering independently, scheduleNextWave checks nearly every remaining child in each wave. Each check searches the same full intended order for that child's ID, making each early wave quadratic in the number of siblings and blocking the event loop in the waves meant to spread out the load.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: repeated linear membership lookups on the projected parent order
- confidence: sure

## The max-wait trace announces a publication that is still blocked by its focus partner
- where: src/throttle/publisher/gate.ts:85 (isEligible)
- scenario: Enable throttle tracing, set notifyMs to 80, focus dwell to 100 and maxWaitMs to 80, and start with A published as focused. Edit A's metadata at t=0 and focus B at t=30. At the first notify timer at t=80, A has reached its cap, so the trace reports a forced publish, but B's cap is t=110 and the focus group remains withheld. A's published focus and pending entry are unchanged at t=80. The trace should describe the cap forcing a publication when the group actually publishes.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: an eligibility probe logs a publication before the group passes its gates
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

