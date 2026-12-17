## A structural reorder can wait out an unrelated child’s lifecycle dwell
- where: src/throttle/publisher/flush.ts:215 (publishWave)
- scenario: With notifyMs 10 and lifecycle dwell 300, start with published siblings A, B and C. Hide A, update its parent’s meta, and pin A at its existing index before the first notify window closes. The pin links the already-dirty parent to dwelling A. Now use setChildOrder to swap B and C while retaining A’s slot. The order write marks the parent as bypassing dwell, but publishWave rejects the entire linked group until A is eligible. The new B/C order should ride the notify window as the transition throttling design specifies for setChildOrder.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts
- size: design
- cause: structural bypass applies to one entry inside a group gated by every member
- confidence: sure

## Bulk child registration repeatedly rebuilds the same published order in a single flush
- where: src/throttle/publisher/flush.ts:15 (projectPublishedOrder)
- scenario: With throttle enabled and no stagger, register thousands of panes in one container before the notify window closes. The first child links with the parent and publishes the intended order, while subsequent children publish individually. Each child triggers a fresh scan of the full intended order plus construction of a growing visible order, so one publication wave of N siblings does quadratic work on the UI thread before notifying subscribers.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts
- size: design
- cause: each registration group reprojects all siblings
- confidence: sure

## A focused pane can publish beneath a hidden ancestor
- where: src/throttle/publisher/globals.ts:41 (linkedEntries)
- scenario: Start with a published visible container and a focused child. Configure focus dwell of 300 ms without lifecycle dwell, then hide the container. Truth blurs the child in the hide operation, but the container publishes hidden while the child and focusedId still report focus for 300 ms. The reverse occurs with lifecycle dwell alone when showing a hidden container and immediately focusing its child: the new focus publishes under the still-hidden container. Published focus should only identify a pane that can hold focus in the published tree.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: focus linking ignores ancestor visibility dependencies
- confidence: sure

## The event-loop guard can strand unrelated pending publications
- where: src/throttle/publisher/flush.ts:240 (publishWave)
- scenario: Queue two nodes for a timer-driven publication. A throttle.published listener on the first writes meta, and a node.metaChanged listener writes a different meta value in response to each change until the store's event-loop guard stops delivery. The guard throws out of publishGroup after the first node was installed. The second node and the committed meta edits remain dirty, their marks skipped scheduling while the flush was active, and the old timer was consumed. Those committed changes stay unpublished until an unrelated later write or an explicit flush.
- evidence: read
- severity: low
- size: function
- cause: notification and rearming are skipped when group event delivery throws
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
