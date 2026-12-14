## A successor policy that redirects focus loses its choice
- where: src/store/focus/succession.ts:41 (succeedFocus)
- scenario: Give two visible sibling panels A and B and a visible panel C elsewhere. With A focused, hide A. A successor policy that focuses C synchronously and returns C blurs C immediately and then focuses it again. If the policy returns undefined after focusing C, built-in succession can replace C with B entirely. A synchronous focus change made during succession should survive, just as a focus change made during the subsequent blur callback does.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: unconditional blur after user policy
- confidence: sure

## Unregistering a focused subtree can leave a removed node's focus machine focused
- where: src/store/lifecycle.ts:258 (detachAndRemove)
- scenario: Focus child A in a group containing visible sibling B. Have a focus transition listener call focusNode(B) when A blurs, then unregister the group. Succession respects the listener's new focus even though B is inside the departing group. Removal clears focusedId but never blurs B, so the public node returned by getNode before removal still reports focused. B's focus subscribers also miss the blur.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: focus redirection bypasses departure scope
- confidence: sure

## Unregistering from a throttle pending listener can leave a dangling root or child link
- where: src/store/lifecycle.ts:70 (registerSnapshotNode)
- scenario: On a throttled store, subscribe to throttle.pending and unregister a particular node when registration first marks it dirty. The node already exists in truth, so unregister succeeds, but the outer registration then appends the removed ID to childOrder or rootIds and emits node.registered. The removed record should never leave a live link behind.
- evidence: read
- severity: high
- fix: src/store/lifecycle.ts
- size: function
- cause: synchronous publication callback before registration links are installed
- confidence: sure

## Synchronous machine listeners can reverse or falsify store lifecycle events
- where: src/store/lifecycle.ts:141 (hideNode)
- scenario: Subscribe to a visible panel's lifecycle machine and call store.showNode(id) on its hidden transition. The inner call emits hidden → visible first, then the outer hide reports visible → visible because it reads the machine's current state after the callback. Store-level observers should see the actual visible → hidden → visible sequence. The same pattern applies to showNode when its machine subscriber hides the panel again.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: store transition emitted after reentrant machine notification
- confidence: sure

## A focus machine listener can leave the store's last transition pointing at a blurred pane
- where: src/store/focus/focus.ts:113 (focusInner)
- scenario: Subscribe to A's focus machine and focus B when A becomes focused. Nested calls emit A blurred and B focused, then the outer call emits A focused even though A is already blurred and B holds focus. A store event subscriber tracking focus ends on A.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: store transition emitted after reentrant machine notification
- confidence: sure

## An in-parent single move reports a cross-parent move and runs transit
- where: src/store/move/move-node.ts:105 (moveNode)
- scenario: Starting with siblings A and B, compare moveNode(A, parent, 1) with moveNodes([A], parent, 1). The single move emits node.moved with equal parent IDs and transitions through releasing and claiming. The batch reaches the same order and emits node.reordered with no transit. Consumers of node.reordered miss the single-node drag reorder, and transit observers see a parent release that never occurs.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: same-parent moves use the reparent path
- confidence: sure

## Batch move can report the wrong source index after a begin listener reorders the parent
- where: src/store/move/move-nodes.ts:89 (moveNodes)
- scenario: Source order is [A,B]. A transaction.begin listener calls setChildOrder(source,[B,A]) when moveNodes([A,B], destination) begins. setChildOrder is allowed, but the move still lands [A,B] and reports A leaving index 0 and B leaving index 1, even though the live source is [B,A]. The batch should preserve the order at removal and report the indices it actually removed, or reject the intervening reorder.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts, src/store/move/reorder.ts
- size: function
- cause: source order and indices captured before synchronous observers
- confidence: sure

## A nested reorder during pin clamping can leave a pin at the wrong index
- where: src/store/move/reorder.ts:125 (setChildOrder)
- scenario: Start with [A,B,C] and A and B pinned at 0 and 1. Call setChildOrder(parent,[B,C,A]). On B's pin change to 0, a listener restores [A,B,C] with another setChildOrder call. The outer clamp resumes with its captured [B,C,A] and writes A's pin as 2 even though A is back at 0. The next unrelated insertion routes around the wrong slot.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: pin updates resume against an obsolete order
- confidence: sure

## A stack fallback listener can reopen a pane and still have its focus taken away
- where: src/store/lifecycle.ts:162 (hideNode)
- scenario: Hide focused tab A in a stack with fallback: 'next'. A container.configChanged listener observes the automatic selection of B and restores A by showing it and making it active. hideNode checked whether A was still hidden before running fallback, then unconditionally moves focus away after that callback. A is visible and active again, but its focus is lost.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: line
- cause: hidden state checked before a synchronous callback
- confidence: sure

## Batch move ignores a destination lock set by its begin listener
- where: src/store/move/move-nodes.ts:94 (moveNodes)
- scenario: A transaction.begin listener locks the batch's destination with setLock(destination,{accept:true}) when a moveNodes transaction starts. The lock is set before any node enters transit, but the entire batch still lands because permissions were checked before emitting begin. Landing should respect the new permission or the operation should defer the intervening permission change.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: lock preflight precedes synchronous begin listeners
- confidence: sure

## A cascade can destroy a descendant locked by its begin listener
- where: src/store/lifecycle.ts:102 (unregisterNode)
- scenario: A transaction.begin listener locks a descendant with setLock(child,{destroy:true}) when unregisterNode begins. This is before any node is removed, but the cascade destroys the newly locked child because the descendant lock walk ran before the listener.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: destroy lock preflight precedes synchronous begin listeners
- confidence: sure

## Strategy change reports a state clear after a listener initializes the new strategy
- where: src/store/container.ts:102 (setStrategy)
- scenario: Switch a container that has saved state to another strategy. A container.strategyChanged listener calls setContainerState to initialize the new strategy. The store emits the new value, then emits a state change to undefined from the outer setStrategy even though the new state is still installed. A subscriber tracking strategy state from its events ends with the wrong value.
- evidence: read
- severity: medium
- fix: src/store/container.ts
- size: function
- cause: state clear notification follows reentrant strategy notification
- confidence: sure

## Focus can raise a pane after the parent disables automatic raising
- where: src/store/focus/focus.ts:37 (focusNode)
- scenario: With [A,B] under raise: 'focus', focus A. A synchronous focus listener clears the parent's raise setting with updateContainerConfig. The deferred raise still sends A to the end of the order because revalidation checks membership and locks but never rereads the setting.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts
- size: line
- cause: stale automatic raise eligibility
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

<!-- done: 13 findings, files read: 10 -->
