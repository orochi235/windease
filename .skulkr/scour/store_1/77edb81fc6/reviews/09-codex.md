## A config patch can drop a literal __proto__ key
- where: src/store/container.ts:35 (updateContainerConfig)
- scenario: A custom strategy uses a JSON object keyed by user-defined names. Applying a parsed patch with an own "__proto__" key to an existing plain config calls the inherited prototype setter instead of storing that key. The configured value is missing from the JSON round trip and may be visible only through inheritance.
- evidence: read
- severity: low
- fix:
- size: line
- cause: assignment through inherited setter
- confidence: sure

## Registering a pre-focused node exposes two focused machines to registration listeners
- where: src/store/lifecycle.ts:108 (registerSnapshotNode)
- scenario: With A already focused, register B after calling B.focus.send('focus') before registration. A node.registered listener that serializes truth captures both machines as focused because the existing focus is reconciled only after the event. Deserializing that snapshot rejects the multiple focused nodes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus reconciliation after registration event
- confidence: sure

## Redirecting a blur during registration can leave two focused nodes permanently
- where: src/store/focus/focus.ts:108 (focusInner)
- scenario: Register a node B whose focus machine is already focused while A is focused in the store. A's blur listener restores focus to another registered panel C. focusInner returns when it sees C, leaving both B and C focused after registration completes.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: aborted focus handoff leaves incoming machine focused
- confidence: sure

## A successor policy can reopen a pane and still cause it to lose focus
- where: src/store/focus/succession.ts:29 (succeedFocus)
- scenario: A successor policy reopens the departing pane when the hide would remove the last visible pane, and returns null. The pane is visible again when the policy returns, but the store proceeds to blur it and emits a hidden succession event. The same reopen from the earlier lifecycle event preserves focus.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: departure condition is assumed after invoking policy
- confidence: sure

## A raw focus handoff can report a pane's blur before its focus
- where: src/store/focus/focus.ts:145 (observeFocus)
- scenario: Focus A, then call B.focus.send('focus') through the exposed machine. A's blur listener redirects focus to C using store.focusNode. B's nested blur event reaches the store bus before the outer B focus event. A consumer tracking B from node.transitioned ends with B marked focused while truth has B blurred and C focused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: previous focus is blurred before the incoming event is delivered
- confidence: sure

## A stack created by promotion loses its declared initial tab
- where: src/store/container.ts:126 (ensureContainer)
- scenario: Promote a leaf with ensureContainer(id, 'stack', { activeId: first, show: 'dropped' }) and register first and second under it in the same task. The second child becomes active. Creating the same stack directly with registerNode preserves the declared first tab during initial population.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: promotion skips the initial population marker
- confidence: sure

## A release observer can make a single move report the wrong source index
- where: src/store/move/move-node.ts:80 (moveOne)
- scenario: Start moving A out of source order [A, B]. A synchronous releasing listener calls setChildOrder(source, [B, A]) while A is still a child. The reorder event puts A at 1, then node.moved says it departed from 0. Applying those events to an indexed mirror removes B instead of A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source index captured before an allowed source reorder
- confidence: sure

## A transaction begin reorder is ignored when choosing a batch's source order
- where: src/store/move/move-nodes.ts:85 (moveNodes)
- scenario: Move A and B together from [A, B] into another container. A transaction.begin listener calls setChildOrder on the source to put B first. That reorder succeeds, but the destination still gets [A, B], and node.moved reports the old indices. The batch is documented to arrive in source order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: batch order and indices captured before transaction begin
- confidence: sure

## A reorder can apply prevalidated placement to a replacement node
- where: src/store/move/reorder.ts:70 (reorderInParent)
- scenario: Reorder a pinned pane with arrivalPlacement containing a size. A synchronous node.pinnedChanged listener unregisters it and registers a different pane with the same ID and lock.resize. The outer reorder applies the prevalidated size to the replacement, even though the replacement's resize lock would refuse that write.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: observer can replace the node between validation and placement write
- confidence: sure

## Flushing from a pending observer can publish a pin at the wrong index
- where: src/store/move/reorder.ts:64 (reorderInParent)
- scenario: In a throttled store, flush to start clean and reorder a pinned pane from index 0 to index 1. A throttle.pending listener flushes when the parent first goes pending. The parent order is already changed, but the child pin still reads 0 because changePin has yet to run. Subscribers can observe this inconsistent snapshot.
- evidence: read
- severity: medium
- fix: src/store/store.ts
- size: function
- cause: reorder has no structural flush guard
- confidence: sure

## Disabling pinning can report a cleared pin after a listener reinstates it elsewhere
- where: src/store/container.ts:216 (setAllowsPinning)
- scenario: A and B are pinned in the same container. Disable pinning, and in A's pin-clear listener move B to a different container and pin it there. Listeners receive B's new pin event and then the delayed B clear event, so an event-driven view says B is unpinned while getPinnedIndex reports its new slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: queued pin notifications survive nested writes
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
