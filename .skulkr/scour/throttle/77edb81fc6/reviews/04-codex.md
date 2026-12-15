## Registering into a dwell-held parent can publish the child without its parent order
- where: src/throttle/publisher/Publisher.ts:80 (stageRegistration)
- scenario: Start with a published container holding A followed by pinned B, and configure lifecycle dwell. Hide B, unregister A so B's pin shifts, then register C in the same container before the notify timer fires. Removing A links the parent to B's dirty entry. B's dwell holds the group, but registration skips linking C because the parent already has a group. C bypasses dwell and publishes with a membership pointing to a parent whose published order still omits C. C should stay pending until the parent can publish an order containing it.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: registration assumes any existing parent group can publish before the new child
- confidence: sure

## A staggered wave can skip the notify window for updates made by subscribers
- where: src/throttle/publisher/flush.ts:33 (schedule)
- scenario: Use notifyMs: 100 and stagger: { batch: 4, ms: 40 }. Change A, then have a subscriber change B once when A publishes. B is outside the current wave's snapshot. Its marks skip scheduling because the wave is still in progress, and the under-budget wave ends by arming an immediate dwell wake for B. This publishes B on the next timer turn instead of coalescing it into a new 100 ms notify window.
- evidence: read
- severity: medium
- size: function
- cause: scheduling suppression drops the notify deadline for new work
- confidence: sure

## Hydration can publish a parent order containing a child still withheld
- where: src/throttle/publisher/drain.ts:77 (reset)
- scenario: Hydrate an existing throttled store with roots A and B queued in the reset drain, in that order. In A's throttle.published handler, register a panel under B. B coalesces into its old entry while the new panel is outside the drain snapshot. The drain copies B's full truth order, and B's throttle.published observers and store subscribers see the panel in childOrder while getNode(panel) is still undefined. The reset should keep the published parent order consistent with the records it actually published.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset's per-node resync skips published child order projection
- confidence: sure

## Publication events use the wave's start time for records committed after callbacks
- where: src/throttle/publisher/flush.ts:153 (publishWave), src/throttle/publisher/drain.ts:80 (reset)
- scenario: With A and B pending, a synchronous throttle.published listener for A spends 80 ms processing an update. B's record is copied only after that listener completes, but B's heldMs excludes those 80 ms. During flushNow or hydration, the same stale timestamp can also mark B forced even if its dwell has expired by the time its record is copied. Both fields describe the time the record actually publishes.
- evidence: read
- severity: low
- size: function
- cause: one timestamp is reused across synchronous observer callbacks
- confidence: sure

## Re-registering an ID before its deletion publishes preserves the old registration rank
- where: src/throttle/publisher/mark.ts:50 (markDirty)
- scenario: With a batch size of 1 and a clock returning the same millisecond for the next operations, unregister published root A, register root B, then register a replacement root A. Both dirty entries have the same since, so the stagger tie-break should publish B first by registration order. A instead keeps its previous rank because the unpublished deletion never cleared it, and the replacement publishes first.
- evidence: read
- severity: low
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: registration rank follows an ID until projected deletion even when the node is replaced
- confidence: sure

## A full flush skips an originally pending node when a listener adds a structural dependency
- where: src/throttle/publisher/flush.ts:118 (publishWave)
- scenario: Leave an edit to root A and an edit to panel B pending, with A first, then call flushNow. In A's throttle.published handler, move B from one clean parent to another clean parent. B's original dirty entry now belongs to a group with two newly dirty parents. Even in full mode the snapshot check rejects the whole group, so flushNow returns with the old B record still published and the already-pending edit still withheld. The full flush should publish B with the parents it now needs for a consistent view.
- evidence: read
- severity: medium
- size: function
- cause: automatic-wave snapshot membership check also restricts full drains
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

<!-- done: 6 findings, files read: 10 -->
