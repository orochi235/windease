## Staggered moves can publish a cycle in an acyclic tree
- where: src/throttle/publisher/globals.ts:53 (pendingParent)
- scenario: With a fixed test-clock tick and stagger batch 1, publish the tree P → A → X → B → Y → Z and a separate root R. Move B to R, then move A to Z in the same tick. Truth is valid after each move. The move groups are {B, X, R} and {A, P, Z}. If P was registered first, the second group publishes first. Z is already published and belongs to the second group, so the dependency check lets A publish under Z while published B still belongs to X. A subscriber calling getAncestors(A) then loops on A → Z → Y → B → X → A. The move that removes B from X must publish before or with the move of A.
- evidence: read
- severity: high
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: parent dependencies inspect the destination record without checking its published ancestry
- confidence: sure

## The event-loop guard can leave unrelated committed updates without a wakeup
- where: src/throttle/publisher/flush.ts:240 (publishWave)
- scenario: Use a throttled store with stagger batch 1 and queue edits to two roots. From the first root's throttle.published listener, start a node.metaChanged listener chain that keeps writing a new value in response to the previous write. The Store stops the chain at its documented event-loop limit and throws from the batch of publication events. The wave's scheduled callback already cleared its handle, and schedule ignored every reentrant mark because flushing was positive. The throw skips scheduleNextWave, leaving the second root and the last committed listener writes pending until some unrelated call schedules another wave.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: next-wave scheduling is skipped when post-publication delivery throws
- confidence: sure

## A burst of child registrations rescans the whole sibling order for every child
- where: src/throttle/publisher/flush.ts:15 (projectPublishedOrder)
- scenario: Register several thousand child nodes in one notify window under one container, with a throttle containing only notifyMs. The first child and parent publish as a pair, leaving the complete intended order in withheldOrders. Each subsequent singleton registration adds the same parent to affectedOrders and filters that full order again, then visits all currently published children for pin projection. A single timer callback does quadratic work before notifying subscribers, even when the children have no pins or dwell configured.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts
- size: design
- cause: each child publication rebuilds the parent's projection from the full order
- confidence: sure

## Copying a typed policy can silently discard inherited settings
- where: src/throttle/publisher/state.ts:113 (createPublisherState)
- scenario: Pass an instance of a class implementing ThrottlePolicy with a side-effect-free prototype getter get notifyMs() { return 100; }. The object supplies a valid number through the declared policy interface. Spreading the instance drops the getter, so publication runs on a microtask instead of the configured timer. Validation also misses a bad value supplied by the same getter because it runs on the copy.
- evidence: read
- severity: low
- fix:
- size: function
- cause: copying enumerable own properties instead of reading declared options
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
