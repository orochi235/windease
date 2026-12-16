## Hydrate can publish a reentrant move without its destination order
- where: src/throttle/publisher/drain.ts:80 (reset)
- scenario: Hydrate a throttled store with a root A followed by a root P containing child B, plus a destination root Q. In A's `throttle.published` listener, move B from P to Q. Reset drains P and B before Q, using each record's latest truth. In B's `throttle.published` callback, B already points to Q but Q's published childOrder still omits B. The move's linked entries should publish together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset drains individual entries after listeners can create new structural links
- confidence: sure

## Cancellation skips valid nullish handles from injectable clocks
- where: src/throttle/publisher/flush.ts:106 (cancelScheduled)
- scenario: Supply an injectable single-slot clock whose `setTimeout` installs a scheduled callback and returns undefined, and whose `clearTimeout(undefined)` releases its slot. With `notifyMs: 10`, register a node and call `flushNow()`. The callback is invalidated in the publisher but the clock's slot is never released, even though the Clock interface leaves handles opaque. This can also leave an underlying timer scheduled after a hydrate.
- evidence: read
- severity: low
- fix: src/throttle/publisher/state.ts
- size: function
- cause: nullish timer handles are conflated with microtask scheduling
- confidence: sure

## Pin reindexing can permanently drop a staggered nested child from its parent's order
- where: src/throttle/publisher/flush.ts:22 (projectPublishedOrder)
- scenario: Start with published root R with pinning enabled and stagger batch 1. In one burst, register nested container G under R, register sibling X under R, pin G at index 1 so truth order is [X, G], then register child Y under G. The first wave publishes R and G together, with G projected to pin index 0 and its order filtered to [] while Y waits. The next wave publishes X and reindexes G to 1 by replacing its published record. When Y publishes in the third wave, G still has an empty order, even after all pending entries clear. Its order should now contain Y.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the pinned record copy loses the WeakMap entry holding its full child order
- confidence: sure

## Reusing an ID across root and child registration corrupts the published root list
- where: src/throttle/publisher/globals.ts:71 (publishGlobals)
- scenario: Register and publish roots R and X. Unregister X, then synchronously register a new X under R before the next flush. After the flush, published X correctly has a membership under R, yet published rootIds still includes X, even after flushNow(). In the reverse direction, a stagger wave for an older unrelated edit can add an old published child to rootIds before that child's replacement root publishes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root reconciliation tests ID presence without checking the published record's membership
- confidence: sure

## An older dwell wake can publish a reentrant edit before its notify window ends
- where: src/throttle/publisher/flush.ts:164 (publishWave)
- scenario: Use notifyMs 100, lifecycle dwell 150 and stagger batch 4. At t=0 hide A and change B's metadata. At the t=100 notification for B, a subscriber edits C's metadata. The in-progress wave defers scheduling for C and the next wake is for A at t=150. The wake publishes C after 50ms, even though the subscriber's edit starts a new notify window ending at t=200.
- evidence: read
- severity: low
- fix:
- size: function
- cause: next-wave scheduling accounts for fresh notify deadlines but wave admission checks only dwell
- confidence: sure

## Cross-linked registration groups can stop publication permanently
- where: src/throttle/publisher/flush.ts:234 (scheduleNextWave)
- scenario: Start with a published root R. In one synchronous burst, register containers G and X under R, then a leaf Y and a container Z under X, then a leaf W under Z. Before the flush, move W to G. The registrations create groups {R, G}, {X, Y}, and {Z, W}. The move merges the first and last groups. The merged group waits for X because Z is unpublished, and X's group waits for R because X is unpublished. Both groups are dwell-eligible but neither publishes, and no wake is armed. This occurs with an empty throttle policy and persists until a forced drain or a mutation that breaks the dependency cycle.
- evidence: read
- severity: high
- fix: src/throttle/publisher/globals.ts
- size: design
- cause: group-level parent dependencies can cycle even when the node tree is acyclic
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

<!-- done: 6 findings, files read: 11 -->
