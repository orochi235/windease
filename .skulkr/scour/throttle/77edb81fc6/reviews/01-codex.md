## A dwell recheck delays unrelated updates until the dwelling node is due
- where: src/throttle/publisher/flush.ts:8 (schedule)
- scenario: With lifecycle dwell of 1 second and default microtask notification, hide A and let the first microtask arm its dwell timer. Then set B's metadata or register B on a later turn. B is eligible immediately, but its mark sees the dwell timer as an already scheduled flush, so B waits for A's deadline instead of publishing on the next microtask. The same timer also misses B's earlier dwell deadline if B is focused under a 100 ms focus dwell.
- evidence: read
- severity: medium
- size: design
- cause: one scheduling flag conflates the notify window with a dwell recheck
- confidence: sure

## Stagger ties follow mutation order instead of registration order
- where: src/throttle/publisher/flush.ts:49 (flush)
- scenario: Register A before B and settle both. With a one-node stagger batch, dirty B then A at the same clock time, as can happen in a synchronous batch. B publishes first because stable sorting preserves dirty-map insertion order. The design specifies A first for equal dirty times.
- evidence: read
- severity: low
- size: function
- cause: missing registration-order tie breaker
- confidence: sure

## Stagger can publish a tree with missing or contradictory links
- where: src/throttle/publisher/flush.ts:55 (flush)
- scenario: With stagger batch 1, register a child under an already published parent. Registration marks the child before the parent, so after the first wave subscribers can read the child with its new parentId while the parent's childOrder still omits it. Moving an existing child can likewise expose one side of the move across multiple waves. Publishing a structural change should preserve both sides of the relationship.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts, src/store/lifecycle.ts, src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: design
- cause: structural mutations are staggered one record at a time
- confidence: sure

## Published focus can identify a node whose published machine is still blurred
- where: src/throttle/publisher/flush.ts:78 (flush)
- scenario: Set focus dwell to 150 ms, focus B from A, and change an unrelated node's metadata before the first flush. That flush publishes the metadata and copies focusedId from truth, so subscribers observe B as focused globally while B's published machine is blurred and A's is still focused. The published focus indicators should describe the same state.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/state.ts, src/store/focus/focus.ts
- size: design
- cause: global focus is copied independently of its gated records
- confidence: sure

## Listener mutations can advance an already deferred stagger wave
- where: src/throttle/publisher/flush.ts:102 (scheduleNextWave)
- scenario: Set notifyMs to 10 and stagger to batch 1 every 40 ms. Dirty A and B, then update C's metadata from A's published listener. The mark arms a 10 ms timer before the outer flush schedules its remainder. That existing timer wins and publishes B 10 ms after A, though B was deferred for 40 ms.
- evidence: read
- severity: medium
- size: design
- cause: a listener's notify timer takes precedence over the stagger deadline
- confidence: sure

## A listener can restart dwell on a node that still publishes in the current wave
- where: src/throttle/publisher/flush.ts:60 (flush)
- scenario: Queue metadata changes on A and B, making both eligible. A's published listener hides B with lifecycle dwell configured. B's existing entry gains dwell, but the outer flush uses its earlier eligibility decision and publishes the new hidden record immediately. B should remain published in its previous state until its restarted dwell opens.
- evidence: read
- severity: medium
- size: function
- cause: eligibility is snapshotted before callbacks that can change it
- confidence: sure

## A nested drain can make the outer flush or reset consume a fresh pending episode
- where: src/throttle/publisher/flush.ts:60 (flush)
- scenario: A and B are queued. A's published listener calls flushNow to drain B, then hides B to start a new dwell episode. The outer wave's saved B ID resolves to the new episode and publishes it immediately. The same sequence in an outer reset consumes the fresh episode and can report a negative heldMs if the callback crosses a clock tick. Both loops should leave the replacement episode to its own schedule.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/drain.ts
- size: function
- cause: drain snapshots identify IDs without identifying their episodes
- confidence: sure

## Reentrant throttle events can leave a listener's withheld set permanently wrong
- where: src/throttle/publisher/mark.ts:84 (markDirty)
- scenario: An earlier throttle.pending listener calls flushNow, while a later pending listener adds the ID to a set and a published listener removes it. The nested published event removes the ID before the later pending listener adds it, leaving a clean ID in the set. Conversely, an earlier published listener that edits the just-published node emits its next pending before a later published listener removes it, leaving a withheld ID absent. The documented set tracker needs episode edges delivered in order to every listener.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/gate.ts, src/store/store.ts
- size: design
- cause: nested emissions overtake dispatch of earlier episode edges
- confidence: sure

## A drained microtask can steal the next flush
- where: src/throttle/publisher/flush.ts:18 (runFlush)
- scenario: Dirty A with microtask scheduling, call flushNow, queue a microtask that reads B, then dirty B. The original A callback is still queued and sees the scheduling flag for B, so it publishes B before the intervening reader runs. The B flush should run at its own queue position.
- evidence: read
- severity: low
- fix: src/throttle/publisher/drain.ts, src/throttle/publisher/state.ts
- size: function
- cause: callbacks share a boolean without a schedule identity
- confidence: sure

## A transition sent through a published machine can stay invisible indefinitely
- where: src/throttle/publisher/gate.ts:11 (publishedRecord)
- scenario: On a throttled Store, publish a visible node and call store.getNode(id)?.lifecycle.send('hide'), using the documented live forwarding. Truth changes, but the forwarded send never marks the node dirty. Published lifecycle stays visible even after flushNow, which only drains marked records. An accepted transition through the exposed machine needs to reach the published view.
- evidence: read
- severity: medium
- fix: src/fsm.ts, src/store/lifecycle.ts, src/store/store.ts
- size: design
- cause: machine forwarding bypasses Store dirty tracking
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

<!-- done: 10 findings, files read: 10 -->
