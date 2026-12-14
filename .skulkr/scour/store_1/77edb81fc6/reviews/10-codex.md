## A pre-focused registration can leave two nodes focused
- where: src/store/lifecycle.ts:108 (registerSnapshotNode)
- scenario: Focus A, then register B after sending `focus` to B's machine. At `node.registered`, both machines are focused and `focusedIdTruth` is A. During the subsequent handoff, let A's blur listener focus C. The outer handoff returns early and leaves B and C both focused, with only C in the store's focus index.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: a pre-focused node is inserted before the handoff can run or be redirected
- confidence: sure

## Redirecting a raw focus transition can publish the focus events in reverse order
- where: src/store/focus/focus.ts:152 (observeFocus)
- scenario: With A focused, send `focus` on B's machine. A's blur listener calls `focusNode(C)`. The nested call blurs B and focuses C. Store listeners receive B's `focused → blurred` event before its `blurred → focused` event, and the last event for B says it is focused while truth has C focused.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the outer event is emitted after the previous machine's reentrant blur
- confidence: sure

## Promoting a newly registered node into a stack loses its declared starting tab
- where: src/store/container.ts:116 (ensureContainer)
- scenario: In one synchronous build, register a node, give it a stack container via `ensureContainer` with `{ activeId: a, show: 'dropped' }`, and register tabs A and B under it. B replaces the declared active tab. The equivalent build with the container supplied at registration retains A, as documented for same-task population.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: promotion never marks the new container as populating
- confidence: sure

## Raw lifecycle destruction leaves focus and the published lifecycle stale
- where: src/store/lifecycle.ts:84 (registerSnapshotNode)
- scenario: Show and focus a pane in a throttled store, flush it, and send `destroy` to its published lifecycle machine. The machine API forwards the send to truth, but the store drops the notification, keeps focus on the destroyed pane, and a later `flushNow()` still exposes the old visible record. The raw destroy followed by a separate unregister is exercised in `src/store.structural-observers.test.ts`.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: every destroy transition is treated as an in-progress unregister
- confidence: sure

## Focus succession stops when a blur listener removes its first choice
- where: src/store/focus/succession.ts:44 (succeedFocus)
- scenario: In a strip with visible focusable panes A, B, and C, focus A and hide it. A blur listener unregisters B synchronously. The built-in successor initially picks B. The subsequent validation discards B and leaves focus empty even though C is still shown and eligible.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the built-in candidate is chosen once before blur callbacks
- confidence: sure

## A same-parent reorder can publish the new order with the old cell or pin
- where: src/store/move/reorder.ts:62 (reorderInParent)
- scenario: Use a throttled grid with `stagger: { batch: 1, ms: 40 }`, register the parent first, then flush it with two children. Reorder the child at index 0 to index 1 with an arrival cell, or reorder it while pinned. The first wave publishes the parent's new order while the child's published placement still has the old cell or pin. A grid can still draw the child at its old cell even after receiving the reorder, and a published pin can name a slot occupied by a different child.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the parent order and child placement are marked independently
- confidence: sure

## Bulk order replacement publishes before its pinned slots are updated
- where: src/store/move/reorder.ts:133 (setChildOrder)
- scenario: Publish parent P with order [A, B] and A pinned to slot 0, using stagger batch 1. Call `setChildOrder(P, [B, A])`. The first wave can expose [B, A] with A's published pin still 0, until a later wave publishes A. Both records describe the same atomic arrangement and should agree on the slot.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: function
- cause: pin repair is outside the parent's publication group
- confidence: sure

## Removing or moving a child publishes stale pins on the surviving siblings
- where: src/store/lifecycle.ts:215 (unregisterNodeInner)
- scenario: In a staggered store with batch 1, publish [A, B] with B pinned at index 1. Unregister A. The deletion and parent's new order publish together, but B's clamped pin is a separate publication, leaving the only child pinned out of range for one wave. Moving A out through either move method has the same gap after source pin clamping.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts, src/store/move/settle.ts
- size: function
- cause: the structural publication group omits surviving children whose pins changed
- confidence: sure

## A batch move uses stale source positions after its begin listener rearranges them
- where: src/store/move/move-nodes.ts:83 (moveNodes)
- scenario: Source order is [A, B]. A `transaction.begin` listener for `moveNodes` sets it to [B, A] via `setChildOrder` before the batch moves both panes to another container. The batch still lands [A, B] and reports source indices from the old order. The legal order update is visible in truth before the batch starts moving the nodes.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: source sorting and index snapshots precede synchronous transaction observers
- confidence: sure

## A reentrant reorder can assign pin index −1 to a pane in its new parent
- where: src/store/move/reorder.ts:67 (reorderInParent)
- scenario: In a throttled store, pin A in P, flush, and reorder A to another slot in P. A synchronous `throttle.pending` observer for P moves A to Q. The nested move settles A's pin in Q, then the outer reorder queries P for A, gets −1, and writes that value to A's live membership. The pane is left with an invalid pin in Q and the outer event reports a reorder to index −1.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: the reorder resumes against an obsolete parent after a synchronous notification
- confidence: sure

## A transit listener's reorder makes a single move report the wrong source slot
- where: src/store/move/move-node.ts:80 (moveOne)
- scenario: Move A out of a stack with order [A, B, C], active A, and `fallback: 'next'`. On A's releasing transition, a listener calls `setChildOrder` with [B, A, C]. The move removes A from index 1 but reports index 0 and selects B using the old order, even though C followed A at removal.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the move retains the source order across synchronous transit observers
- confidence: sure

## Disabling pinning can report a stale pin clear after a new pin was created
- where: src/store/container.ts:216 (setAllowsPinning)
- scenario: P has pinned children A and B. On the first `node.pinnedChanged` callback for A, move B to Q and pin B there. B's new pin event is delivered, then the outer loop emits B's precomputed clear event. An event consumer now believes B is unpinned even though B holds a slot in Q. The structural-observer tests already exercise moving B from the first child's pin callback.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: the loop delivers historical pin clears after nested pin mutations
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/reorder.ts

<!-- done: 12 findings, files read: 10 -->
