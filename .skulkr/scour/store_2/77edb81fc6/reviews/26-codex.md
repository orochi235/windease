## Removing a sibling reports a reorder for a pin that stayed put and misses a pin that shifted
- where: src/store/move/order.ts:35 (arrange)
- scenario: Start with [A, P, B, Q], pin P at 1 and Q at 3, then unregister A. The new order is [B, P, Q]. The event comparison uses [P, B, Q] as its baseline, so it reports P moving from 0 to 1 even though P kept slot 1, and emits no reorder for Q's real shift from 3 to 2. The Events section of docs/concepts.md promises a reorder when a pinned child's slot shifts.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: indices taken after filtering out departures
- confidence: sure

## Moving a focused pane into a hidden container leaves it focused
- where: src/store/move/settle.ts:44 (settle)
- scenario: Focus a visible pane in a visible source, hide a second container, and move the pane into that hidden container with moveNode or moveNodes. The move keeps focusedId and the pane's focus machine focused, and records it up the new ancestry. Hiding the destination after performing the same move clears or hands off focus instead. The pane cannot hold focus under the hidden ancestor according to refusesFocus.
- evidence: read
- severity: medium
- fix: src/store/focus/succession.ts
- size: function
- cause: moved focus is remembered without checking its new ancestry
- confidence: sure

## A destroyed survivor makes an unrelated departure fail in an auto-unsplit group
- where: src/store/move/settle.ts:98 (coalesceParent)
- scenario: Put A and B in a nested autoUnsplit group, then send the documented raw lifecycle destroy transition to B. B remains registered in childOrder. Moving A out leaves B as the sole recorded child, so coalesceParent tries to unsplit and move B. assertMoveSource rejects the destroyed B, rolling back A's valid move. The same automatic unsplit can roll back unregistering A.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: automatic promotion counts destroyed children as movable survivors
- confidence: sure

## Moving a floating overlay can switch the visible tab in its old stack
- where: src/store/move/move-node.ts:95 (moveOne)
- scenario: Use floatingStrategy(stackStrategy) with tiled tabs A and C and B between them in childOrder. Select B, set its placement.floating to true, and leave the inner stack's activeId set to B and fallback set to 'next'. The stack now shows A while B is an overlay. moveNode(B, otherParent) treats visible B as a departing tab and switches the stack to C. moveNodes([B], otherParent) checks B's tiled eligibility before the move and correctly keeps A showing.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: departure captures lifecycle visibility without stack membership
- confidence: sure

## A departure hook can leave a replacement node's parent order pointing at a missing record
- where: src/store/lifecycle.ts:373 (detachAndRemove)
- scenario: Unregister pane A under a surviving container whose attached strategy's depart hook unregisters the already-destroyed A and registers a fresh pane with the same ID under that container. The nested unregister does not run depart again because A's lifecycle is already destroyed. The outer detach resumes after destroy, deletes the replacement's record and subscription by ID, and leaves its ID in the parent's childOrder. The repository already exercises synchronous unregister calls from depart hooks in src/store.participants.test.ts.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: teardown resumes by ID after a reentrant strategy hook
- confidence: sure

## Files read

src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts
src/store/move/settle.ts
src/store/move/transit.ts
src/store/options.ts
src/store/participants.ts

<!-- done: 5 findings, files read: 10 -->
