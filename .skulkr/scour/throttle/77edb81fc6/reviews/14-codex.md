## A replacement root changes the published root order before its record publishes

- where: src/throttle/publisher/globals.ts:82 (publishGlobals)
- scenario: Publish roots A and B in that order. With a one-node stagger batch, dirty B, then unregister A and register a replacement root with the same ID before the wave. B publishes first. The published root list changes to [B, A] because A's old record passes the root filter against the new truth order. Subscribers see the old A in the replacement's slot. The original root should keep its published position until the replacement record publishes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: root filtering checks ID and membership without checking registration identity
- confidence: sure

## A hydrate drain can leave an empty notify timer behind

- where: src/throttle/publisher/drain.ts:81 (reset)
- scenario: Hydrate in place with notifyMs set while A and B both have pending writes and both IDs survive the hydrate. In A's throttle.published listener, call setMeta on B. The write joins B's pending episode and arms a fresh notify timer because reset already cancelled the old timer. Reset then drains B and notifies synchronously with the new metadata. The timer later calls subscribers again with no changes. A timer should remain armed only when the observer's work leaves a change pending.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset drains listener writes after they schedule a wake
- confidence: sure

## Removing staggered roots can reorder the roots that remain published

- where: src/throttle/publisher/globals.ts:85 (publishGlobals)
- scenario: Publish roots A, B, C. With notifyMs of 10 ms and stagger batch 1, register D at t=0 and unregister A and B at t=1. D publishes first, giving [A, B, C, D]. Once A's removal publishes, the projection starts with [C, D] and splices the still-published B at its old absolute index 1, producing [C, B, D]. The surviving published roots should remain [B, C, D] until B's removal publishes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: old absolute positions reused after earlier roots disappear
- confidence: sure

## The hydrate drain can split changes that require a newly registered node

- where: src/throttle/publisher/drain.ts:76 (reset)
- scenario: Hydrate a snapshot containing root A and a child B under another root P, with A drained before B. A's throttle.published listener registers a new container root Q and moves B from P to Q. B's move joins its pending episode and links B with P and Q. Reset excludes Q because it was registered during the callback and is absent from both the original dirty snapshot and the published map. It still drains B and P, leaving subscribers with B.membership.parentId equal to Q while getNode(Q) is undefined. The same exclusion splits a focus handoff if B was focused in the snapshot and the listener registers a focusable Q and focuses it. B publishes blurred while focusedId still points to B. Both operations should publish their dependent records together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts
- size: function
- cause: reset filters newly registered records out of required publication groups
- confidence: sure

## A pinned reorder can wait out an unrelated lifecycle dwell

- where: src/throttle/publisher/mark.ts:104 (joinStructuralChanges)
- scenario: Publish a container that allows pinning with A followed by visible, pinned B. Configure lifecycle dwell of 500 ms and notifyMs of 10 ms, hide B, then reorder B into slot 0 before the notify window expires. The parent order gets a bypass mark but the dependent pin update on B keeps B's lifecycle dwell. Joining those records makes the parent order wait roughly 500 ms. The reorder should take effect on its notify window with a consistent pin slot.
- evidence: read
- severity: medium
- fix: src/store/move/reorder.ts, src/store/pins.ts
- size: function
- cause: the structural order bypass is absent from its linked pin update
- confidence: sure

## A burst of metadata edits repeatedly scans the entire sibling order

- where: src/throttle/publisher/flush.ts:50 (syncPublishedRecord)
- scenario: A live data feed updates metadata on every pane in a container with hundreds of children. Even when every edit preserves membership, each singleton publication adds the same parent to affectedOrders and projectPublishedOrder traverses every child. The burst takes quadratic work in the number of panes. Updating an existing leaf's metadata should leave the parent projection untouched when the membership and pin are unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: order projection treats every member write as a structural change
- confidence: sure

## The unthrottled store reads the throttle clock on every scheduling call

- where: src/throttle/publisher/flush.ts:87 (schedule)
- scenario: Construct a Store without throttle and patch pane metadata several times in one turn. Even after the plain subscriber microtask is already queued, each scheduling call reads clock.now() before checking the queued work. Injecting a counting clock makes the extra calls observable. The unthrottled path should coalesce with one microtask and skip throttle timing work, as required by the opt-out design.
- evidence: read
- severity: low
- fix:
- size: function
- cause: passthrough shares the timed scheduling path
- confidence: sure

## A batch of root registrations repeatedly searches the full truth root list

- where: src/throttle/publisher/globals.ts:85 (publishGlobals)
- scenario: Build a store-driven workspace with many independent roots in one notify window before first publication. Each root can publish in its own group even with stagger disabled. Until the last root publishes, globalsDirty stays set and every group rescans the truth root array once per previously published root using includes. Across the entire burst this is cubic work in the root count, even though every root is an append and no old root requires preservation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repeated linear containment scans during each root projection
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

<!-- done: 8 findings, files read: 11 -->
