## Pending eligibility can report an open gate while a linked focus record still dwells
- where: src/throttle/publisher/mark.ts:27 (pendingOf)
- scenario: Publish focus on A, configure 100 ms of focus dwell and 500 ms of lifecycle dwell, then hide A and let focus pass to B. B's pending snapshot says it is eligible after 100 ms, but the publisher requires A and B to pass their dwell gates together and will hold B until A is eligible. The snapshot should report when the linked gate opens.
- evidence: read
- severity: low
- fix: src/throttle/payloads.ts
- size: function
- cause: pending eligibility considers only the queried entry
- confidence: sure

## Reset can publish a parent order that references an unpublished child
- where: src/throttle/publisher/drain.ts:74 (reset)
- scenario: On a throttled store with a positive notify window, leave an unrelated node A and a container P pending, in that order. During a reset, have A's throttle.published listener register a new child C under P. The reset updates P from live truth when it reaches P, but C was absent from the drain snapshot. P's published childOrder includes C while getNode(C) is still undefined, including during the synchronous reset notification. The parent and child should become observable together or the published order should omit C until it publishes.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset drains entries individually and skips child-order projection
- confidence: sure

## A staggered re-registration can publish a child before its new parent's order
- where: src/throttle/publisher/Publisher.ts:80 (stageRegistration)
- scenario: With notifyMs 20 and stagger batch 1, publish containers P and Q and child B under Q. Unregister B, register a different child A under P, and register a new node with ID B under P before the first wave. B is still linked to Q through its earlier removal, and P is already linked to A, so the second registration leaves these groups separate. The first wave can publish B with parent P and remove it from Q's order while P's published order still omits B. Both sides of B's parent link should agree in that wave.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: the registration shortcut ignores a child's existing structural group
- confidence: sure

## A re-registered ID keeps the old node's stagger priority
- where: src/throttle/publisher/mark.ts:50 (markDirty)
- scenario: Publish roots A then B. Unregister A and register a fresh root A before the deletion publishes. Flush, then dirty B and the new A in the same clock tick with stagger batch 1. A publishes first because its rank from the original registration survives, even though B was registered before the current A.
- evidence: read
- severity: low
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: registration rank is cleared only when an absent truth record publishes
- confidence: sure

## Filtering withheld children leaves published pin slots inconsistent with their order
- where: src/throttle/publisher/flush.ts:10 (projectPublishedOrder)
- scenario: Publish a pin-enabled parent P, register A then B under it in one notify window, and pin A at index 1, producing truth order [B, A]. With stagger batch 1, the first wave commits P and A as their linked group and withholds B. The projection filters P's order to [A], but A's published placement still says pinned: 1. A's published pin should refer to its slot in the published order.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts
- size: design
- cause: order projection drops withheld predecessors without updating pin positions or deferring the dependent records
- confidence: sure

## A linked registration can leave pre-existing work pending after flushNow
- where: src/throttle/publisher/flush.ts:118 (publishWave)
- scenario: Dirty an unrelated A then change container P's config, with both still pending. During flushNow, A's throttle.published listener registers a child under P, linking the new episode to P's existing one. The new child was absent from the wave snapshot, so the full drain skips the whole group and returns with even P's original config change unpublished. Work pending when flushNow starts should settle synchronously.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full drains apply the same fixed snapshot membership check as scheduled waves
- confidence: sure

## Stagger bypasses the notify window for a fresh update during a partial wave
- where: src/throttle/publisher/flush.ts:33 (schedule)
- scenario: Configure notifyMs: 100 and stagger: { batch: 5, ms: 40 }. Publish just A in a wave and let its published listener update unrelated B. B's normal notify schedule is suppressed while the wave is active. Because the wave did not reach the batch limit, the next wake is calculated from B's already-open dwell gate and arms a zero-delay timer. A fresh update made after A publishes should open its own 100 ms notify window when there is no stagger backlog.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reentrant scheduling suppression ignores whether a stagger backlog exists
- confidence: sure

## Publish telemetry uses the drain start time for records committed after synchronous listeners
- where: src/throttle/publisher/flush.ts:153 (publishWave)
- scenario: Start flushNow with A pending and B due to finish a 100 ms dwell in 5 ms. If A's published listener takes 20 ms of synchronous work, B commits after its dwell ends, but the wave reports forced: true and understates B's heldMs because it uses the time before A's callback. Reset uses the same drain-wide timestamp and can make the same mistake.
- evidence: read
- severity: low
- fix: src/throttle/publisher/drain.ts
- size: line
- cause: commit telemetry shares a timestamp across intervening user callbacks
- confidence: sure

## A linked pair overruns the stagger budget even when it fits in the next wave
- where: src/throttle/publisher/flush.ts:107 (publishWave)
- scenario: With stagger batch 2, dirty a root first and then register a child under a different, clean parent in the same notify window. The first wave commits the root and then commits the parent and child together, for a total of three. The pair fits intact in the next wave, so preserving its atomicity does not require exceeding the configured budget.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the capacity check ignores the size of the next linked group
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
src/throttle/publisher/mark.ts
src/throttle/publisher/state.ts

<!-- done: 9 findings, files read: 10 -->
