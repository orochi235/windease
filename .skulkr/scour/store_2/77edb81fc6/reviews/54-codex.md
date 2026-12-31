## A focus handoff can destroy a pane rescued by its callback
- where: src/store/lifecycle.ts:447 (unregisterSubtree)
- scenario: Unregister a group containing the focused pane. Its successor is raised in a container whose float strategy preserves implicit positions through a registered placement control. If that control moves the departing pane to a safe container, the cascade still destroys it there. The cascade checks ancestry before the handoff, and detachAndRemove checks only registration identity afterward. A pane already moved out should survive, as it does when an earlier departure hook moves it out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cascade eligibility checked before reentrant focus handoff
- confidence: sure

## A focus handoff can bypass a destroy lock taken during the handoff
- where: src/store/lifecycle.ts:460 (unregisterSubtree)
- scenario: Unregister a focused pane whose successor is raised. A placement control called while preserving positions for that raise can set lock.destroy on the departing pane. The final destroy guard has already run, so the pane is destroyed and the transaction commits. A lock taken during the operation should refuse an unforced removal and roll back the transaction, as a lock taken by an earlier departure hook does. The same window applies to a focused descendant at line 446.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final destroy guard precedes reentrant focus handoff
- confidence: sure

## Reselecting a departing stack tab during a cascade skips its fallback
- where: src/store/lifecycle.ts:431 (unregisterSubtree)
- scenario: A stack in order [X, G, Y] has activeId G and fallback 'next'. Unregister G, a group with two panes and focus on the first pane to be removed. The early focus handoff selects Y. A departure hook for either pane then selects G again through setActiveChild while G is still a registered tab. The final handoff skips leaveStack because G's parent ID is unchanged, and its lifecycle observer also skips fallback because G is already marked as departing. The commit leaves activeId G dangling and the stack displays X instead of applying 'next' and displaying Y.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early fallback cached by parent ID despite intervening selection writes
- confidence: sure

## Floating can write a position after the arriving pane has been destroyed
- where: src/store/move/move-node.ts:146 (moveOne)
- scenario: Call floatNode to move a pane into a floatingStrategy container. The source host's depart hook sends 'destroy' to the arriving pane's lifecycle. The destination processes the destruction before the float placement exists. Because isStillIn checks identity and parent only, moveOne then calls PLACE_ARRIVAL, which writes a position for the destroyed pane into the destination's floating state. Even unregistering the pane afterward cannot deliver another destroy transition to clear that position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: arrival placement does not recheck lifecycle after departure hooks
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/installation.ts
src/store/lifecycle.ts
src/store/locks.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts

<!-- done: 4 findings, files read: 10 -->
