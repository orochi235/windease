## An indexed graft can reorder its root in a different parent
- where: src/snapshot/graft.ts:103 (graft)
- scenario: A node.registered listener routes a newly grafted leaf to a different container with moveNode, as registration listeners are allowed to do. The graft then applies the original destination's at index to the new container through the forced reorder helper. If the listener instead unregisters the leaf, the same call throws after registration. The initial slot belongs to the original attachment and should cease to apply once that attachment is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale attachment after synchronous registration notification
- confidence: sure

## A registration listener can interrupt a graft halfway through its subtree
- where: src/snapshot/graft.ts:97 (graft)
- scenario: Graft a saved group with children while a node.registered listener removes incoming groups that the host no longer needs. The listener can unregister the group while its child order is still empty. The next child registration throws NodeNotFoundError for the now-missing parent, even though the snapshot passed preflight and registration and removal events already fired. Listeners should see a fully attached subtree or the walk should stop when its attachment is invalidated.
- evidence: read
- severity: medium
- fix: src/snapshot/deserialize.ts, src/store/lifecycle.ts
- size: design
- cause: registration callbacks run before descendant attachment
- confidence: sure

## A transaction-begin listener can invalidate graft's preflight
- where: src/snapshot/graft.ts:93 (graft)
- scenario: A transaction.begin listener freezes the destination by setting its accept or arrange lock before the graft callback runs. Graft already checked the lock outside the transaction. Snapshot registration bypasses accept and the explicit slot helper forces the reorder despite the new lock. A listener that registers an ID matching a saved descendant produces a partial graft instead, because registration throws only after attaching its ancestors. Graft should check the current destination and IDs before writing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: permission preflight precedes synchronous transaction notification
- confidence: sure

## In-place hydrate records partial deletions in transaction-based history
- where: src/snapshot/deserialize.ts:50 (hydrate)
- scenario: Wire history to transaction.begin and transaction.end as in the undo guide, then load a saved layout into a populated store outside an undo or redo callback. Each old root is removed in a separate unregisterNode transaction, so the guide's endTransaction(serialize(store)) captures the progressively emptied store. Registration of the replacement roots has no enclosing transaction. Undo can land on an empty or partially deleted layout instead of the previous complete layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement has no outer transaction
- confidence: sure

## Split migration unlocks nested seams in arrange-locked layouts
- where: src/snapshot/migrate/v5.ts:199 (migrateToV5)
- scenario: Save a v4 recursive split containing three visible panes with lock.arrange on its container. Before migration every seam belongs to that container, so the lock prevents resizing from any seam. Migration keeps the lock on the outer strip but gives its synthetic inner strip only a possible resize lock. The inner seam now dispatches against an unlocked container and can write pane sizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generated groups inherit descendant resize restrictions but omit the source arrange restriction
- confidence: sure

## Nested split migration loses cross-axis pane size caps
- where: src/snapshot/migrate/v5.ts:199 (migrateToV5)
- scenario: Save a horizontal legacy split with one plain pane on the left and two vertically stacked panes with maxSize.w of 180 on the right. The legacy strategy propagates that 180px cap to the right branch at the outer horizontal seam. Migration creates an uncapped right-hand group. In a 600px-wide container the group receives about half the width, and its vertical strip stretches the two panes across it, past 180px. Preserving the cap is independent of restoring the old split ratio.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generated groups omit the subtree size bounds seen by the outer split
- confidence: sure

## Files read
src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts
<!-- done: 6 findings, files read: 11 -->
