## Reset can publish a moved child ahead of its parents’ child orders
- where: src/throttle/publisher/drain.ts:69 (reset)
- scenario: Publish roots P, Q, and A with child B under P. Take a snapshot, dirty P, Q, A, and B in that order with metadata edits, then deserialize the snapshot into the same store. In A's `throttle.published` listener, move B from P to Q. P and Q have already drained. The move coalesces into B's queued entry and links it with the new entries for P and Q. Reset still drains B alone. At B's `throttle.published` event and at the reset's subscriber notification, B names Q as parent, but Q's published child order still omits B. The move's linked records should become observable together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts, src/throttle/publisher/globals.ts
- size: function
- cause: reset drains original entries individually after listener mutations
- confidence: sure

## A focus handoff involving the empty node ID can publish two focused records
- where: src/throttle/publisher/globals.ts:38 (linkedEntries)
- scenario: Use `asNodeId('')` for a focus-capable node, publish it as focused, then register another node whose focus machine is already focused, with `notifyMs: 10` and `dwell: { focus: 100 }`. The registration bypasses dwell, while blurring the old record starts a dwell. The truthy-ID check skips the link, so the new record can publish as focused while the empty-ID record still reads focused. Both should switch in the same publication.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check on a nullable string ID
- confidence: sure

## Crossed parent dependencies can stop automatic publication altogether
- where: src/throttle/publisher/flush.ts:234 (scheduleNextWave)
- scenario: With throttling on and a notify window, start with published roots P and Q. Within one synchronous burst, register one ordinary child under each root, then register container X under P and container Y under Q. Register leaf V under X and leaf W under Y, then move V to Q and W to P before the window fires. The moves merge X into Q's group and Y into P's. Unpublished X waits for P's group, and unpublished Y waits for Q's group. The wave skips both groups and arms no wake, despite both groups being dwell-eligible. The truth tree is acyclic, and the linked changes should publish together without an explicit flush.
- evidence: read
- severity: high
- fix: src/throttle/publisher/globals.ts
- size: design
- cause: contracting structural groups can make parent-order dependencies cyclic
- confidence: sure

## A full stagger wave can publish a subscriber edit before its notify window
- where: src/throttle/publisher/flush.ts:220 (scheduleNextWave)
- scenario: With `notifyMs: 100` and `stagger: { batch: 1, ms: 40 }`, edit A while all records are clean. At t=100, A publishes and a subscriber edits B. The completed wave had no eligible overflow, but reaching its batch count makes the publisher treat B as leftover work. B publishes at t=140 instead of t=200, skipping most of the fresh notify window for that edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reaching the batch count is treated as proof of eligible overflow
- confidence: sure

## A write from a publication listener can postpone an unrelated dwell wake
- where: src/throttle/publisher/flush.ts:218 (scheduleNextWave)
- scenario: With `notifyMs: 80`, `dwell: { lifecycle: 100 }` and no stagger, hide A at t=0 and B at t=10. The t=80 notify wakes at neither gate and schedules t=100. When A publishes at t=100, its listener sets metadata on C, arming a notify for t=180. B's gate opens at t=110, but the existing notify timer prevents scheduling its dwell wake. B stays visible until t=180 even though its notify window and dwell have both elapsed by t=110.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an armed notify timer unconditionally takes precedence over earlier dwell deadlines
- confidence: sure

## Reusing a root ID for a child can leave the child listed as a root indefinitely
- where: src/throttle/publisher/globals.ts:73 (publishGlobals)
- scenario: Publish roots A and P. Unregister A and register a panel with the same ID under P before the next notify window. Both changes coalesce into one episode, so the published map changes directly from root A to child A. The root-retention check sees that A still exists in the map and keeps it in `rootIds`, even after the new membership and P's child order are published. Readers can render A both as a root and under P. The inverse replacement can also expose a root ID before the old child record is replaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root visibility is inferred from ID presence without checking published membership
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
