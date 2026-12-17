## Stopping a listener loop can strand unrelated pending publications
- where: src/throttle/publisher/flush.ts:241 (publishWave)
- scenario: Hide one pane with a 150 ms lifecycle dwell and edit another pane's metadata with a 10 ms notify window. In the edited pane's throttle.published listener, trigger a metadata edit that a node.metaChanged listener keeps answering with another edit. At 10 ms, Store delivery cuts off the response loop and throws event-loop out of publishGroup. The firing timer has already cleared its slot, and any edits committed during delivery saw flushing > 0 and skipped scheduling. The unrelated hidden pane never publishes at 150 ms unless a later write or an explicit flush restarts publication.
- evidence: read
- severity: medium
- size: function
- cause: rearming depends on successful event delivery
- confidence: sure

## Max-wait tracing reports a forced publication before the linked group can publish
- where: src/throttle/publisher/gate.ts:83 (isEligible)
- scenario: Use a 100 ms focus dwell and a 150 ms max wait. Publish visible A as focused, blur it at 0 ms, then focus and blur A again and focus visible B at 80 ms. The gate check on A logs a forced publish at 150 ms. The handoff still waits for B's 180 ms dwell deadline. A remains the published focus owner until 180 ms, when both records publish after their dwell and A's published event reports forced=false.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: eligibility check logs a completed publish
- confidence: sure

## Staggered sibling registration repeatedly scans the full registration burst
- where: src/throttle/publisher/flush.ts:15 (projectPublishedOrder), src/throttle/publisher/flush.ts:339 (scheduleNextWave)
- scenario: Cold-start a container by registering a few thousand children in one notify window with stagger batch 8. Once the parent order publishes, each later child publication filters the parent's full intended order again, and every wave walks the remaining dirty entries to schedule the next one. This makes an ordinary flat burst quadratic in sibling count and can consume the frame time that staggering is intended to preserve.
- evidence: read
- severity: low
- size: design
- cause: full order and backlog scans repeated across waves
- confidence: sure

## Copying a throttle policy drops options exposed through prototype getters
- where: src/throttle/publisher/state.ts:113 (createPublisherState)
- scenario: Pass a class instance implementing ThrottlePolicy with a pure notifyMs getter that returns 32 from application settings. The spread copies only own enumerable properties, so the resulting Store publishes on a microtask instead of using a 32 ms timer. A stagger object implemented with pure batch and ms getters similarly becomes an empty object and fails policy validation.
- evidence: read
- severity: low
- size: function
- cause: object spread misses inherited option values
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
