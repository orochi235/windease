## Canceling a resize can restore the previous strategy's state into its replacement
- where: src/store/installation.ts:26 (captureContainerInstallation)
- scenario: A custom strategy's reducer changes container state from 10 to 20 during a logged resize. The host then swaps the same container to another strategy and initializes that strategy's state to 20. Canceling the logged resize treats the new state as the old gesture's write and restores 10. The cancellation should leave state owned by the replacement strategy alone, including when the original strategy ID was reinstalled.
- evidence: read
- severity: medium
- fix: src/drag-log.ts
- size: function
- cause: resize state ownership tracks the container but omits the strategy installation
- confidence: sure

## A rehome hook can put the destination inside the branch about to be destroyed
- where: src/store/lifecycle.ts:301 (unregisterNode)
- scenario: A root has sibling groups A and B, and A has pane P. Call `unregisterNode(A, { rehome: B })`. B's attached strategy land hook moves B under A when P arrives. B was a valid destination at preflight and is still live after the move, but the final cascade now destroys B and P. The public rehome should reject and roll back when its destination becomes a descendant of A before removal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rehome topology is validated before hooks but unchecked before cascade
- confidence: sure

## A group rescued during a cascade can miss its automatic prune
- where: src/store/lifecycle.ts:448 (unregisterSubtree)
- scenario: A zone A contains an autoPrune group B with a single pane P. When A is unregistered, B's attached strategy depart hook moves B to another zone as P leaves. P's slot has already been removed when the hook runs. The cascade skips B because it escaped A, and the descendant removal path never settles B. The surviving zone is left with an empty autoPrune group even though the removal just took its last child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cascade assumes every parent of a removed descendant will also be removed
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

<!-- done: 3 findings, files read: 10 -->
