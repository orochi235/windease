## A pending listener can reverse container config and state change events

- where: src/store/container.ts:57 (updateContainerConfig), src/store/container.ts:93 (setContainerState)
- scenario: Flush a throttled store, then change a container's gap from 4 to 8. A throttle.pending listener normalizes the gap to 12. The nested update emits 8 → 12 first, then the outer update emits 4 → 8 with truth already at 12. An event-driven mirror ends up at 8. The same sequence applies to container state.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: dirty marking invokes observers before emitting the mutation event
- confidence: sure

## A pending listener can recreate a container before its removal is reported

- where: src/store/container.ts:172 (removeContainer)
- scenario: Remove an empty grid capability on a flushed throttled store. A throttle.pending listener sees the capability gone and installs a strip capability on the same node. Observers receive container.added for the strip, then container.removed for the grid on that ID. A listener tracking which nodes have a container sees the final event as removal even though the strip exists.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: pending callback runs before the removal event
- confidence: sure

## A lifecycle transition can be reported backward after a pending listener reopens the node

- where: src/store/lifecycle.ts:85 (registerSnapshotNode lifecycle observer)
- scenario: Hide a visible panel on a flushed throttled store. A throttle.pending listener sees the panel hidden and calls showNode to keep that panel open. The store reports hidden → visible followed by visible → hidden, even though truth is visible at the end. A listener mirroring the transition payload ends up treating the panel as hidden.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: lifecycle observer calls dirty listeners before reporting its transition
- confidence: sure

## A blur listener can restore focus to the subtree being hidden

- where: src/store/focus/succession.ts:47 (succeedFocus)
- scenario: Focus panel A in a group, with visible panel B outside it. A host reinstates A when it sees a blur transition, as it might when keeping focus in an active editor. Hide the group. Succession selects B, but the blur listener focuses A again and succession accepts that result. The focused panel remains under the hidden group and the successor event names A.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/focus/focus.ts
- size: function
- cause: hiding does not temporarily exclude the departing subtree from focus
- confidence: sure

## Move callbacks can see a node detached from both parents

- where: src/store/move/move-node.ts:102 (moveOne), src/store/move/move-nodes.ts:114 (moveNodes)
- scenario: Move A from source S to target T in a flushed throttled store. When S first emits throttle.pending, its truth child order already omits A, but A still reports S as its parent. The single-move path can also emit a target pending notification after A points to T and before T lists it. A synchronous consumer snapshotting truth from these callbacks can capture broken parent-child links.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: synchronous dirty notifications run between the two sides of relinking
- confidence: sure

## A nested reorder can invalidate the indices reported by setChildOrder

- where: src/store/move/reorder.ts:166 (applyChildOrder)
- scenario: Set order from [A,B,C] to [B,C,A]. On the first node.reordered event have a listener set order back to [A,B,C]. After the nested operation finishes, the outer call still reports C and A at their obsolete indices from [B,C,A]. An event-driven position mirror processes these after the events describing the final order.
- evidence: read
- severity: medium
- size: function
- cause: reorder notification loop keeps emitting after a nested order replacement
- confidence: sure

## A raise can report an obsolete order after a pending listener reorders the same parent

- where: src/store/focus/focus.ts:107 (raiseIn)
- scenario: Raise A in [A,B] on a flushed throttled store and have a throttle.pending listener restore [A,B] via setChildOrder. The nested reorder reports A back at index 0, then raise reports A at index 1 even though it is still at index 0.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: pending callback can replace the order before the raise event
- confidence: sure

## Strategy change followed by a synchronous flush produces an unmatched publication event

- where: src/store/container.ts:114 (setStrategy)
- scenario: Start with a clean throttled container and subscribe to container.strategyChanged with a handler that calls flushNow to display the new strategy immediately. setStrategy stages a dirty episode and calls the handler before reporting it. flushNow emits throttle.published for the container and deletes the episode. The later report closure skips throttle.pending, so the publication event has no corresponding start event. ensureContainer stages its episode the same way before container.added.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts, src/throttle/publisher/gate.ts
- size: design
- cause: draining a staged episode does not account for its deferred pending notification
- confidence: sure

## Batch move reports old source slots when a releasing listener reorders the source

- where: src/store/move/move-nodes.ts:89 (moveNodes)
- scenario: Move A and B from a source ordered [A,B,C]. On A's releasing transition, a listener changes the source order to [B,A,C] through setChildOrder. The batch still lands [A,B] and reports their source indices as 0 and 1. Those indices describe the order before the listener's already-reported change. The single-node path reads the source order after releasing listeners and reports the actual slot at removal.
- evidence: read
- severity: medium
- size: function
- cause: source order and event indices are captured before releasing observers run
- confidence: sure

## An unregister pending callback can save a snapshot that fails to hydrate

- where: src/store/lifecycle.ts:264 (detachAndRemove)
- scenario: On a flushed throttled store, unregister a child and serialize truth in the parent's throttle.pending listener. The parent's order already omits the child, whose record still points to that parent and whose lifecycle has yet to be destroyed. serialize includes the live child, and deserialize rejects the resulting broken parent-child links.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: the parent is marked dirty before teardown removes the child's side of the link
- confidence: sure

## Re-enabling pinning from a cleared-pin listener can produce a false unpin event

- where: src/store/container.ts:235 (setAllowsPinning)
- scenario: Disable pinning on a parent with pinned children A and B. In A's unpin listener, re-enable pinning and restore B's pin. B reports its newly restored pin, then the outer loop reports that B was unpinned even though B still holds its slot. A consumer mirroring the pin events drops B from its pinned set.
- evidence: read
- severity: medium
- size: function
- cause: per-child notifications use saved pin changes after synchronous listeners mutate them
- confidence: sure

## Reorder can erase a grid cell assigned by a nested reorder

- where: src/store/move/reorder.ts:86 (applyReorder)
- scenario: A same-parent grid drop reorders A with clearCell: true, using the options passed by DragEngine's ordinary flow drop. On the parent's throttle.pending event a host snaps A to a specific cell with reorderInParent and arrivalPlacement.cell. When the outer reorder resumes, A is still under the same parent, so the outer releaseCell deletes the new cell and places A in flow.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: placement cleanup only checks node identity and parent after a nested mutation
- confidence: sure

## Hiding a newly registered node throws despite the lifecycle guide's silent-refusal contract

- where: src/store/lifecycle.ts:176 (hideNode)
- scenario: Register a pane and immediately call hideNode to apply an initially hidden preference. Its lifecycle is mounted, so Machine.send refuses the transition and the store throws illegal-transition. The Showing and hiding nodes guide explicitly says unsupported requests can be made without guarding because they are silently refused.
- evidence: read
- severity: low
- fix: src/guide/03-01-showing-and-hiding.stories.mdx
- size: line
- cause: store facade converts a refused machine transition into an exception
- confidence: sure

## Single and batch moves report different pin state for the same arrival

- where: src/store/move/move-node.ts:138 (moveOne), src/store/move/move-nodes.ts:161 (moveNodes)
- scenario: Move a child pinned at source index 2 into an empty target. In the single move's node.moved listener, the child is at target index 0 but getPinnedIndex still returns 2. A one-item batch reports the same move with pin 0 already applied. If the target disallows pins, a single move still reports pin 2 while the batch reports null.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: single move reports arrival before clamping destination pins
- confidence: sure

## A placement listener can invalidate the destination index before node.moved fires

- where: src/store/move/move-node.ts:133 (moveOne), src/store/move/move-nodes.ts:146 (moveNodes)
- scenario: Move a celled pane A to index 0 in a target already containing B. When the cell is cleared, a node.placementChanged listener puts the existing pane B first using setChildOrder. The store then reports A moved to index 0, although the target is already [B,A]. A consumer applying the event's toIndex records the wrong order.
- evidence: read
- severity: medium
- size: function
- cause: destination indices are captured before placement observers run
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

<!-- done: 15 findings, files read: 10 -->

