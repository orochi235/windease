## A pending listener can remove a container before its added event fires
- where: src/store/container.ts:138 (ensureContainer)
- scenario: In a throttled store, flush an empty leaf to publication, then have a throttle.pending listener remove its empty container when ensureContainer makes it dirty. The listener removes it and emits container.removed. The original call then emits container.added for a node that has no container, leaving a listener maintaining a capability index with a false entry.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: Container addition is outside the structural callback guard and emits after synchronous publication hooks.
- confidence: sure

## Swapping strategy in a pending listener reverses strategy change events
- where: src/store/container.ts:110 (setStrategy)
- scenario: With throttling enabled and a clean container on strip, call setStrategy to select grid. A throttle.pending listener immediately selects stack for the same container. The inner call emits grid → stack, then the outer call emits strip → grid even though stack is already current. A strategy registry listener following the events ends up on grid.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: Dirty marking calls synchronous observers before the strategy-change event has been delivered.
- confidence: sure

## Flushing from a focus event leaves published focus behind truth
- where: src/store/focus/focus.ts:165 (observeFocus)
- scenario: In a throttled store, publish a blurred focusable root and subscribe to its focus transition. Have the listener call flushNow and read focusedId and the published node's focus state. The event fires before the node's dirty mark, so the explicit flush cannot publish the accepted transition and the listener still reads the previous focus.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: Focus transitions emit synchronous notifications before registering the updated record for publication.
- confidence: sure

## Reentrant focus can overwrite the newer focus memory
- where: src/store/focus/succession.ts:71 (rememberFocus)
- scenario: In a throttled store, put A inside group G and B directly under G's parent P. Start from clean records and focus A. When G becomes pending from the focus-memory write, have its pending listener focus B. The nested change remembers B on P, then the outer loop resumes and overwrites P with A. Focus ends on B but P remembers A.
- evidence: read
- severity: medium
- size: function
- cause: The ancestor walk continues writing after a synchronous callback supersedes its focus change.
- confidence: sure

## Focus succession gives up when a blur listener hides its first candidate
- where: src/store/focus/succession.ts:45 (succeedFocus)
- scenario: Put visible focusable siblings A, B and C in that order, focus A, and hide B from a listener for A's blur. Hiding A picks B before blur. The candidate fails the post-blur check, leaving no focused node and reporting a null successor even though C is visible and eligible.
- evidence: read
- severity: medium
- size: function
- cause: Successor selection is performed once before callbacks that can invalidate the result.
- confidence: sure

## A registration listener can hide a tab that registration then makes active
- where: src/store/lifecycle.ts:112 (registerSnapshotNode)
- scenario: After a stack with show: 'dropped' and fallback: 'next' finishes its initial population, register a new tab. A node.registered listener shows the tab and then hides it based on saved preferences. Hiding it cannot apply fallback because the old tab is still active. Registration then writes the hidden tab as activeId, so showing that tab later unexpectedly steals selection.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: Arrival activation follows the registration event and checks membership without accounting for lifecycle changes made by listeners.
- confidence: sure

## A batch move reports pre-transaction indices after a begin listener reorders the source
- where: src/store/move/move-nodes.ts:94 (moveNodes)
- scenario: Move A and B from a source ordered [A, B] into another container. In transaction.begin for moveNodes, use setChildOrder to change the source to [B, A]. The call is allowed inside the callback and emits its reorders, but the outer batch still inserts [A, B] and reports fromIndex 0 for A. The source order at release is [B, A], with A at 1.
- evidence: read
- severity: medium
- size: function
- cause: The batch snapshots source order and indices before transaction.begin calls synchronous listeners.
- confidence: sure

## Single-node moves report the wrong source index after a release listener reorders it
- where: src/store/move/move-node.ts:80 (moveOne)
- scenario: Move A from [A, B] to another container. In the releasing transit event, order the source as [B, A] with setChildOrder. The reorder succeeds and emits its own events, then the move reports that A departed from index 0 even though the last source mutation put it at 1. Stack fallback also receives the pre-listener sibling order.
- evidence: read
- severity: medium
- size: function
- cause: Reordering remains callable during a move that has already captured the old index and neighbor order.
- confidence: sure

## A pending listener can flush a new order before its pin indices are repaired
- where: src/store/move/reorder.ts:133 (setChildOrder)
- scenario: Flush a throttled parent ordered [A, B] with A pinned at 0. Use setChildOrder to reverse the list and call flushNow from the parent's throttle.pending event. Subscribers see [B, A] with A still pinned at 0. This call is an explicit whole-list reorder, so the published pin should move with A to 1 in the same update.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: Explicit reorder marks the parent dirty before pin repair and does not defer forced publication.
- confidence: sure

## Flushing from child registration can deliver the parent's published event before its pending event
- where: src/store/lifecycle.ts:108 (registerSnapshotNode)
- scenario: In a throttled store with a clean parent, register its first child. A throttle.pending listener for the child calls flushNow. Registration has queued dirty entries for both child and parent, but is still delivering the first pending event. The flush emits throttle.published for both, then registration emits throttle.pending for the already-published parent. A consumer following the documented pending-ID set pattern retains the parent indefinitely if nothing changes again.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/throttle/publisher/Publisher.ts
- size: function
- cause: Registration's synchronous observer can force a flush before all linked pending announcements have been delivered.
- confidence: sure

## Flushing while disabling pinning can publish only some of the cleared pins
- where: src/store/container.ts:221 (setAllowsPinning)
- scenario: In a clean throttled container with two pinned children, turn off pinning and flushNow from the first child's throttle.pending listener. Truth already holds the new policy and both cleared pins, but the parent and second child have yet to be marked. Subscribers see pinning still enabled with only one child's pin cleared, even though this operation commits the entire policy change together.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: A synchronous observer can flush between dirty marks and before the records are grouped for publication.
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

<!-- done: 11 findings, files read: 10 -->
