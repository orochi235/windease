## A strategy change can report freshly installed state as cleared
- where: src/store/container.ts:103 (setStrategy)
- scenario: Switch from a strategy with existing state to a new one. A synchronous container.strategyChanged listener calls setContainerState to install the new strategy's initial state. The listener's state change is emitted first, followed by a stateChanged event reporting the old state changing to undefined, even though the new state is already installed. An event-driven consumer ends up showing cleared state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous observer runs before the outgoing state change is reported
- confidence: sure

## A successor policy's explicit focus redirect is overwritten
- where: src/store/focus/succession.ts:38 (succeedFocus)
- scenario: Hide the focused pane A. A successor policy calls store.focusNode(C) to transfer focus to C and returns null to decline automatic succession. The outer operation unconditionally blurs C and leaves no focus. An explicit focus change made during successor selection should survive, as a focus redirect from the blur listener already does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source focus is checked before invoking the policy and assumed current afterward
- confidence: sure

## A throttling observer can leave a newly registered child orphaned
- where: src/store/lifecycle.ts:71 (registerSnapshotNode)
- scenario: In a throttled store, a throttle.pending listener for a newly registered panel unregisters its parent, for example when the panel arrives after its host has closed. The listener runs after the child was inserted into the node map and before it was added to the parent's childOrder. The cascade misses the child, and registration resumes with no parent to update, leaving a live node with a dangling parentId. Registration needs to complete the parent link before observation can trigger a cascade.
- evidence: read
- severity: high
- fix:
- size: function
- cause: registration exposes a half-linked child through a synchronous publisher callback
- confidence: sure

## A throttling observer can leave two nodes focused
- where: src/store/focus/focus.ts:111 (focusInner)
- scenario: In a throttled store with no focused node, focus panel A inside P. A throttle.pending listener for P redirects focus to panel B. The listener sees A in focusedId while A's machine is still blurred, so the nested blur of A is refused by its machine. B becomes focused, then the outer call resumes and focuses A's machine too. Both machines end up focused even though focusedId names B.
- evidence: read
- severity: high
- fix: src/store/focus/succession.ts
- size: function
- cause: focus memory writes expose the new focusedId before the focus machine has transitioned
- confidence: sure

## Reopening a pane during stack fallback still takes focus away
- where: src/store/lifecycle.ts:162 (hideNode)
- scenario: Hide the focused active tab of a stack configured with fallback: 'next'. In the synchronous container.configChanged listener for that fallback, reopen the tab and make it active again. The outer hide still runs focus succession and transfers focus away from the visible, active tab. The lifecycle transition listener can already reopen a pane without losing its focus, and the fallback listener needs the same protection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lifecycle is rechecked before the fallback callback but assumed unchanged afterward
- confidence: sure

## Announcing a destroy-lock change at transaction start does not stop the cascade
- where: src/store/lifecycle.ts:102 (unregisterNode)
- scenario: Unregister a group with an unlocked child. A transaction.begin subscriber sets the child's destroy lock, such as when the host marks a document as protected. The store accepts the lock update and then destroys the child even though the transaction callback has not performed any removal yet. The cascade must honor the live lock before removing anything.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cascade lock validation precedes a synchronous transaction observer
- confidence: sure

## Batch moves use stale source indexes when the transaction observer reorders siblings
- where: src/store/move/move-nodes.ts:94 (moveNodes)
- scenario: Move A and B from one parent. A transaction.begin listener calls setChildOrder on that parent to change [A, B, C] to [B, C, A]. That reorder succeeds, but the batch lands the children in the former A, B order, contrary to its source-order rule, and node.moved reports the former indexes. Derive the order and indexes from the state that is actually moved, or prevent that reorder while the batch is in flight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source-order snapshot taken before a synchronous observer allowed to reorder it
- confidence: sure

## Reordering a whole container can overwrite a pin in another container
- where: src/store/move/reorder.ts:125 (setChildOrder)
- scenario: A source holds pinned A at 0 and B at 1. Set its order to [B, A]. In B's pinnedChanged listener, move A into a second container at slot 2. That move updates A's pin to 2. The outer pin-clamp loop resumes and overwrites A's pin with its stale source index 1. The next insertion in the second container can pull A away from slot 2.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: pin clamping resumes a stale sibling iteration after emitting pin changes
- confidence: sure

## Staggered publication can expose a parent's new child order before the child exists
- where: src/store/lifecycle.ts:77 (registerSnapshotNode)
- scenario: Configure stagger with batch: 1, publish a container, then register a panel in it. The existing parent ranks ahead of its newly registered child, so one wave publishes a childOrder containing the panel while getNode(panelId) still returns undefined. Join the two dirty records so observers see the registration together, as they do for moves and removals.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: child registration marks both records but omits their structural publication group
- confidence: sure

## A claiming event exposes an inconsistent tree to synchronous snapshots
- where: src/store/move/move-node.ts:81 (moveNode)
- scenario: Subscribe to node.transitioned to serialize truth at the claiming stage of a cross-parent move. The child is gone from the source's childOrder, still names the source as its parent, and is absent from the destination's childOrder. The full snapshot includes the child and fails parent-child validation when deserialized. The batch move also emits claiming after unlinking its sources and before linking the destination.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: claiming notifications fire between unlinking and relinking the tree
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

<!-- done: 10 findings, files read: 10 -->
