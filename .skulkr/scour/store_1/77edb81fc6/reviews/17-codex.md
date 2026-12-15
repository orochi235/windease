## Config change events can arrive in reverse order
- where: src/store/container.ts:57 (updateContainerConfig), src/store/container.ts:93 (setContainerState)
- scenario: With throttling enabled and a clean container at config A, a host updates it to B and a throttle.pending listener updates it to C. The listener runs inside replaceContainer before the outer event, so configChanged reports B → C and then A → B while truth stays C. An event-driven mirror ends at B. State changes have the same sequence through the same helper.
- evidence: read
- severity: medium
- fix: src/store/core.ts
- size: function
- cause: pending notification precedes the mutation event
- confidence: sure

## Restoring a hidden node during its blur can defeat focus succession
- where: src/store/focus/succession.ts:50 (succeedFocus)
- scenario: Focus A beside visible B and install a focus-transition listener that restores focus to A on blur, for example to retain editor focus when leaving an editor. Hide A. The succession code blurs A without marking the hidden subtree as departing, the listener refocuses A, and the remaining succession reports A as the successor instead of selecting B or preserving an explicit redirect outside A.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/focus/focus.ts
- size: function
- cause: hide succession lacks a departing-subtree guard
- confidence: sure

## Removing a container can report promotion before removal
- where: src/store/container.ts:172 (removeContainer)
- scenario: With throttling enabled, flush a node with an empty container. Install a throttle.pending listener that calls ensureContainer on that node, then call removeContainer. The replacement is added during markDirty, so container.added precedes container.removed and the node still has a container when removal is reported. A capability mirror processing those events ends with the container missing.
- evidence: read
- severity: medium
- size: line
- cause: pending notification precedes the removal event
- confidence: sure

## Disabling pinning can report a clearing after a child has been pinned again
- where: src/store/container.ts:235 (setAllowsPinning)
- scenario: Pin two children in A, then disable pinning on A. In the first child's pin-cleared listener, move the second child to B and pin it there. The second child's new pin event fires immediately, then the original loop emits its old clearing event. A consumer tracking that child's pin from events ends at null while the child holds a slot in B.
- evidence: read
- severity: medium
- size: function
- cause: deferred pin events are emitted after superseding edits
- confidence: sure

## Throttled lifecycle events can report a hide after a listener has reopened the node
- where: src/store/lifecycle.ts:85 (registerSnapshotNode lifecycle observer)
- scenario: With throttling enabled, flush visible A and listen for A's throttle.pending event to reopen A when its truth state is hidden. Call hideNode(A). replaceNode emits pending before the store reports the hide, so the nested show reports hidden → visible first and the outer hide reports visible → hidden last. The event sequence ends at hidden while A is visible.
- evidence: read
- severity: medium
- size: function
- cause: pending notification precedes the lifecycle event
- confidence: sure

## Moving a focused pane during a pending notification can leave stale focus memory
- where: src/store/focus/succession.ts:75 (rememberFocus)
- scenario: Put pane P in group G under root A, with root B elsewhere. In a throttled store, flush, then move P to B from G's throttle.pending listener when G first remembers P. The nested move clears the old focus memory and remembers P under B. The outer walk resumes with G's old parent and writes P into A's lastFocusedId even though P now belongs to B.
- evidence: read
- severity: medium
- size: function
- cause: ancestor walk resumes from a stale record after a callback
- confidence: sure

## Moving a celled pane can report an out-of-date destination slot
- where: src/store/move/move-node.ts:133 (moveOne), src/store/move/move-nodes.ts:148 (moveNodes)
- scenario: Move grid pane P, which has a cell, to a destination where it initially lands last. A node.placementChanged listener handles the cell removal by applying the host's destination order with P first. Both move paths then report node.moved with the old last index. A listener mirroring the landing index disagrees with the destination's truth order.
- evidence: read
- severity: medium
- size: function
- cause: destination order sampled before placement observers
- confidence: sure

## Reordering can publish the new order while retaining the old grid cell
- where: src/store/move/reorder.ts:85 (applyReorder), src/store/move/move-nodes.ts:133 (moveNodes)
- scenario: In a throttled grid with stagger batch size 1, flush a parent and its unpinned celled child, then reorder the child to a new index. The parent can publish in one wave while the child's cell deletion waits for the next. The grid still places the pane at its old explicit cell under the new order. The same-parent batch path joins its publication group before marking the child's placement dirty, so it can split these changes too.
- evidence: read
- severity: medium
- size: function
- cause: missing publication link between order and placement
- confidence: sure

## A superseded setChildOrder can still report old slots for later siblings
- where: src/store/move/reorder.ts:166 (applyChildOrder)
- scenario: Change [A, B, C] to [C, B, A]. A node.reordered listener on the first changed sibling restores [A, B, C] with setChildOrder. That nested call emits the restored slots, then the outer loop still reports A moving to index 2, although A occupies index 0.
- evidence: read
- severity: medium
- size: line
- cause: bulk reorder event loop does not recheck live order
- confidence: sure

## Raising a pane can report a reorder that a pending listener already reversed
- where: src/store/focus/focus.ts:107 (raiseIn)
- scenario: In a flushed throttled container with order [A, B], call raise(A). A throttle.pending listener restores [A, B] with setChildOrder. raiseIn emits its original A → index 1 event after the restoration events, although A remains at index 0.
- evidence: read
- severity: low
- size: function
- cause: reorder event uses an order superseded by a pending callback
- confidence: sure

## A snapshot taken after a direct lifecycle destroy can fail to hydrate
- where: src/store/lifecycle.ts:87 (registerSnapshotNode lifecycle observer)
- scenario: Use the supported direct lifecycle.send('destroy') on a registered root and serialize the store before explicitly unregistering it. Serialization excludes the destroyed node but leaves the root ID. Hydration rejects that snapshot as missing its root. For a destroyed leaf, the surviving parent instead lists a missing child. Direct destroy is supported while retaining the registration, so the snapshot must account for such retained records.
- evidence: read
- severity: medium
- fix: src/snapshot/serialize.ts
- size: function
- cause: destroyed records are filtered without filtering their links
- confidence: sure

## Registering an already focused node can publish a focused ID whose machine is blurred
- where: src/store/lifecycle.ts:106 (registerSnapshotNode)
- scenario: In a throttled store with focused A already published, register B with its focus machine already focused. A focus-transition listener flushes on A's blur. The store stages A's blur before it stages B's registration, so the flush publishes A as blurred while still exposing A as focusedId and withholding B. The next publication is needed to repair the focus view.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: focus handoff can publish before incoming registration is staged
- confidence: sure

## A destroy listener can leave a turn attached to a replacement pane
- where: src/store/lifecycle.ts:275 (detachAndRemove)
- scenario: A host handles the synchronous lifecycle destroy event by requesting a timed turn for the departing pane. The pane is still registered during that event, so turnTo accepts it, after detachAndRemove's only deletion from the turn map. If the host later registers a new pane with the same ID before the turn finishes, tick can apply the departed pane's angle to the replacement.
- evidence: read
- severity: medium
- fix: src/store/turn.ts
- size: function
- cause: turn cleanup runs before the last callback that can enqueue a turn
- confidence: sure

## A pending listener can move a child before its registration event
- where: src/store/lifecycle.ts:108 (registerSnapshotNode)
- scenario: In a throttled store, a host listening for a newly registered child's throttle.pending event moves the child into an existing destination. markRegistration calls that listener before node.registered, so node.moved fires before the child has been registered as far as a mutation-event consumer is concerned. If a pending listener removes the new child instead, node.unregistered fires and the matching node.registered never arrives.
- evidence: read
- severity: low
- fix: src/throttle/publisher/Publisher.ts
- size: function
- cause: registration exposes pending callbacks before its mutation event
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

<!-- done: 14 findings, files read: 10 -->
