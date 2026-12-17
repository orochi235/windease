## Hydration can publish a child before its newly registered destination
- where: src/throttle/publisher/drain.ts:76 (reset)
- scenario: Serialize two roots, one of which has a child. Dirty the standalone root first and then the child, and deserialize the snapshot into the same store. When the standalone root's throttle.published event fires during reset, register a new container and move the child into it. When reset reaches the child's original episode, its filter excludes the new container from the move group but publishes the child and its old parent. The child's published membership then names a missing container until the next wave. Deferring a registration should defer its dependent move as well.
- evidence: read
- severity: medium
- size: function
- cause: reset filters individual members out of an atomic publication group
- confidence: sure

## A staggered root deletion moves surviving roots out of order
- where: src/throttle/publisher/globals.ts:85 (publishGlobals)
- scenario: Publish roots A, B, C in that order with a stagger batch of one, then unregister A and B in one notify window. When A's deletion publishes first, truth's root list is [C] and B is still published. Inserting B at its old absolute index of 1 produces [C, B] until the next wave. Removing just A from the published list should leave [B, C].
- evidence: read
- severity: medium
- size: function
- cause: retained roots are inserted at indices that still count already-deleted roots
- confidence: sure

## A staggered child can be held by an unrelated dwell on its parent
- where: src/throttle/publisher/globals.ts:57 (pendingParent)
- scenario: Under batch-one stagger, register two children under an already published container. The first wave publishes the parent with the first child and saves the full intended order for the second. Hide the parent before the next wave, with a lifecycle dwell longer than the stagger interval. The second child's registration waits for that dwell and getPending reports the parent's gate, although its slot was already published in the intended order and can be projected without revealing the parent's hidden state.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts, src/throttle/publisher/flush.ts
- size: function
- cause: parent dependency checks dirty status without checking whether the published order already covers the child
- confidence: sure

## Publishing a burst of roots does cubic work before notifying subscribers
- where: src/throttle/publisher/globals.ts:85 (publishGlobals)
- scenario: Cold-load 1,000 standalone nodes into a throttled Store without stagger. Every single-root publication recomputes globals, then calls truth.rootIds.includes for each previously published root. The repeated linear searches make about 167 million ID comparisons in one flush, delaying subscribers even though building the root list needs only one pass per group.
- evidence: read
- severity: low
- size: function
- cause: repeated linear membership lookups inside per-group root projection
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
