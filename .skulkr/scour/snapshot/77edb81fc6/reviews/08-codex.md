## A graft can bypass a destination lock set by its transaction listener
- where: src/snapshot/graft.ts:93 (graft)
- scenario: A synchronous transaction.begin listener sets lock.accept on the destination when the label is graft. Start a graft into the initially unlocked destination. The listener locks it before the first registration, but snapshot registration bypasses accept checks and attaches the subtree anyway. The graft should respect the new lock unless forced. The same gap bypasses a newly set arrange lock on indexed grafts.
- evidence: read
- severity: medium
- size: function
- cause: permission checks precede the transaction.begin callbacks
- confidence: sure

## A registration listener can redirect an indexed graft's forced reorder
- where: src/snapshot/graft.ts:103 (graft)
- scenario: A node.registered listener sends the new graft root to a different container with store.moveNode. After the listener returns, graft applies the index intended for the original destination to the other container, bypassing its arrange lock. If the listener removes a grafted leaf instead, the reorder throws because the node is gone. The index should apply only to the registered root while it still belongs to the requested destination.
- evidence: read
- severity: medium
- size: function
- cause: post-registration reorder selects the live parent without checking its identity
- confidence: sure

## A graft can fail after adding nodes because its ID check ran before transaction listeners
- where: src/snapshot/graft.ts:69 (graft)
- scenario: Graft a root with a child whose ID is initially free. A transaction.begin listener registers a node with that child ID before the graft callback runs. The graft registers its root, then throws DuplicateNodeError at the child. The documented collision guarantee requires rejection before any graft node is attached.
- evidence: read
- severity: medium
- size: function
- cause: ID validation and registration are separated by a synchronous callback boundary
- confidence: sure

## In-place hydration exposes the wipe as separate undo steps
- where: src/snapshot/deserialize.ts:49 (hydrate)
- scenario: Wire history to store subscriptions and transaction boundaries as in src/history.test.ts, then load a saved layout directly with deserialize(store, snap) while two old roots are present. Each unregisterNode ends its own transaction, so history records the store with one old root and then the empty store before the reset publishes the loaded layout. Undoing the load visits those partial states instead of restoring the pre-load layout in one step.
- evidence: read
- severity: medium
- size: function
- cause: root removals open individual transactions outside a hydrate transaction
- confidence: sure

## A saved pin can point past the end of the saved child order
- where: src/snapshot/serialize.ts:42 (serializeNode)
- scenario: Set a pin on B at index 1 in a parent ordered [A, B], then invoke A's lifecycle destroy transition as in src/snapshot.test.ts. serialize filters A from the parent's order but copies B's pin as 1. The output has only B at index 0 and disagrees with the deserialized store, which restores B's pin at 0.
- evidence: read
- severity: low
- size: function
- cause: pin slots are copied before accounting for omitted siblings
- confidence: sure

## Migrated split groups keep an inherited resize lock after its source is unlocked
- where: src/snapshot/migrate/v5.ts:204 (migrateToV5)
- scenario: Restore a legacy split whose nested pair contains a resize-locked panel. After migration, unlock that panel with store.setLock(panelId, {}). The generated group still has its own resize lock, so its parent's seam continues treating the group as locked despite all original panes now being unlocked.
- evidence: read
- severity: medium
- size: design
- cause: a descendant's resize lock is copied into independent persistent state
- confidence: sure

## A migrated strict split accepts a single pane into an empty container
- where: src/snapshot/migrate/v5.ts:53 (stripConfigFor)
- scenario: Restore an empty legacy split with recursive: false, or empty a restored strict split by removing its panes. The old strategy's canAccept required exactly two items. The migrated strip uses maxItems: 2, so it accepts a drop of one pane into the empty container.
- evidence: read
- severity: low
- fix: src/layout/strip/config.ts, src/layout/strip/strategy.ts
- size: design
- cause: an exact-count admission rule is translated into an upper bound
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

<!-- done: 7 findings, files read: 11 -->
