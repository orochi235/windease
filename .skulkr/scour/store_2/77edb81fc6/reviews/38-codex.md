## Cascade teardown can destroy a child locked by an earlier departure hook
- where: src/store/lifecycle.ts:374 (unregisterSubtree)
- scenario: Unregister a group containing two unlocked panes. In the strategy's depart callback for the first pane, use the store to set the remaining pane's destroy lock, for example when the departing pane leaves it responsible for pending work. The preflight already ran and the cascade destroys the newly locked pane anyway. A non-forced cascade should refuse and roll back when a descendant's destroy lock blocks its removal.
- evidence: read
- severity: medium
- size: function
- cause: destroy locks checked only before cascade callbacks
- confidence: sure

## Moving the cascade root from a departure hook reports and settles the wrong parent
- where: src/store/lifecycle.ts:383 (unregisterSubtree)
- scenario: Unregister a group in A whose child departure hook moves the group to B. The group is still visible and the move targets a parent outside the removal, so it can move. The final detach reads its live membership and removes it from B, but node.unregistered names A and the outer cleanup only settles A. B can be left empty despite autoPrune.
- evidence: read
- severity: medium
- size: function
- cause: removal event and coalescence use the parent captured before callbacks
- confidence: sure

## Rehome can pull back a pane that a teardown hook has already moved elsewhere
- where: src/store/lifecycle.ts:242 (unregisterNode)
- scenario: A React binding unmounts with rehome, with one owned child slated for removal and a surviving pane slated for rehome. The owned child's strategy depart hook moves the survivor into another container. The already captured kids list still includes the survivor, so moveNodes pulls it out of that container into the rehome target. If the hook unregisters the survivor instead, moveNodes throws for the missing ID and rolls the unmount operation back. Rehome should move the surviving children still belonging to the outgoing binding.
- evidence: read
- severity: medium
- size: function
- cause: rehome list captured before nested teardown callbacks
- confidence: sure

## A redirected float writes placement for the abandoned destination
- where: src/store/move/move-node.ts:132 (moveOne)
- scenario: Float a pane from A to desktop B. In A's strategy depart hook, redirect that pane into C using moveNode. The pane still has the original lifecycle, so the outer move runs PLACE_ARRIVAL and computes B's placement for a pane now in C. The float callback also applies B's returned strategy state when there is one. The original arrival should apply destination-specific placement only while the pane resides in B.
- evidence: read
- severity: medium
- size: line
- cause: post-hook arrival check validates identity but omits parent
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts

<!-- done: 4 findings, files read: 8 -->
