## Reusing a root ID for a child leaves a permanent phantom root
- where: src/throttle/publisher/globals.ts:74 (publishGlobals)
- scenario: Publish root A, unregister A, then register a new node with ID A under existing root B before the next flush. After the replacement publishes, A is still in published rootIds even though its published record has a parent. Further flushes keep reinserting A because a record with that ID still exists. The reverse replacement also leaks ahead of its wave if an unrelated group publishes first, since the old child record is enough to admit the new root ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root retention checks ID presence without checking membership
- confidence: sure

## Reset can expose two focused nodes during a reentrant handoff
- where: src/throttle/publisher/drain.ts:82 (reset)
- scenario: With A published as focused and X, B, and A dirty in that order, deserialize a snapshot with A still focused. In X's throttle.published listener, focus B. Both focus changes coalesce into the entries reset has yet to drain. The next throttle.published callback, for B, sees B and A both focused while store.focusedId still points to A. The handoff should publish the two records together as it does in a normal wave.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset resyncs linked dirty records one at a time after reentrant writes
- confidence: sure

## A projected pin update can permanently drop a nested container's new children
- where: src/throttle/publisher/flush.ts:22 (projectPublishedOrder)
- scenario: With stagger batch 1, start with published container G and its unpinned child container P. Register X then Y under G, set G's child order to [Y, P, X], pin P at its current slot, and register Z under P before the first flush. The first wave publishes G, X, and P together, projects P's pin to 0 while Y is withheld, and saves P's intended order [Z] on P's projected record. The Y wave restores P's pin to 1 by replacing that record without transferring its saved order. The Z wave publishes Z with parent P, but P's visible child order stays empty even after all entries settle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a pin rewrite drops the withheld child order keyed by record identity
- confidence: sure

## A notify window armed by a subscriber can push an existing dwell past its deadline
- where: src/throttle/publisher/flush.ts:217 (scheduleNextWave)
- scenario: Configure notifyMs 30 and lifecycle dwell 100. Hide A at t=0. The t=30 flush leaves A dwelling and arms a t=100 wake. An unrelated edit at t=51 moves the next flush to t=81. A subscriber that makes a fresh edit during the t=81 notification arms a timer for t=111, which suppresses A's t=100 dwell wake even though A has already waited through its notify window.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an armed notify timer takes precedence over an earlier dwell deadline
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
