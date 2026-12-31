## Repeated in-place restores retain every intermediate lifecycle identity
- where: src/snapshot/deserialize.ts:81 (hydrate)
- scenario: Keep a declarative Panel mounted while undo/redo repeatedly restores snapshots containing its ID. useNodeBinding retains the original lifecycle and checks ownership through followsSnapshotRestore. The WeakMap value for each identity holds the next identity strongly, so the live original keeps the whole chain reachable. Memory and the cost of each ownership check grow with the number of restores even when the store always has the same number of nodes.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: forward-linked replacement identities retained by the mounted binding
- confidence: sure

## Hydrate treats the first new tab in a restored stack as part of its initial build
- where: src/snapshot/build-node.ts:86 (registerSnapshotTree)
- scenario: Restore a saved stack with show: 'dropped' and activeId set to tab A. Register and show a new tab B immediately after deserialize returns, such as when opening a document after restoring the workspace. Snapshot registration marks the restored stack as populating until a microtask, even though its saved order and selection are already installed. selectArrival skips B and leaves A selected. The same call after a microtask selects B.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: snapshot registration opens the initial-population window
- confidence: sure

## Restoring a preset after one snapshot omits it leaves it orphaned from its mounted React owner
- where: src/snapshot/deserialize.ts:58 (hydrate)
- scenario: Save a store containing a mounted declarative Panel. In one React act, restore a snapshot without that panel and then restore the original snapshot, keeping the same Panel mounted throughout. The second hydrate finds no previous lifecycle for the panel ID, so followsSnapshotRestore cannot connect the saved replacement to the mounted binding. The restored node stops following the panel's props and survives when the Panel unmounts.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: restore lineage requires the node to exist in every intermediate snapshot
- confidence: sure

## A fixed-height legacy stack with a default pane size leaves unused space after migration
- where: src/snapshot/migrate/v5.ts:219 (migrateToV5)
- scenario: Load an old vertical stack saved with fill: false, defaultItemSize: 80, a 100px placement.size.h on its first pane, and a second pane without sizing hints. In a 500px viewport with no gap, the old stack's explicit-size branch gave the second pane the remaining 400px. The migrated strip's unhinted sizing uses defaultItemSize for that pane even beside stored pixels, giving it 80px and leaving 320px empty.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: the old default size policy applied only in the absence of explicit pane heights
- confidence: sure

## A legacy split saved before its panes are shown restores both competing fixed sizes
- where: src/snapshot/migrate/v5.ts:153 (preserveFirstExplicitSize)
- scenario: Register two mounted panes A and B under a v4 horizontal split without initialized state, give each a placement.size.w of 180, and save before calling showNode. Restore the snapshot, show both panes, and lay them out in a 600px viewport. Migration builds the pair from the mounted children but skips its first-pane precedence rule. The strip keeps both panes at 180px. The legacy split would use 180px for A and give B the 416px left after the 4px gutter.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mounted panes participate in tree reconstruction but are excluded from explicit-size precedence
- confidence: sure

## Files read

src/snapshot/build-node.ts
src/snapshot/deserialize.ts
src/snapshot/graft.ts
src/snapshot/index.ts
src/snapshot/migrate/renames.ts
src/snapshot/migrate/v4.ts
src/snapshot/migrate/v5.ts
src/snapshot/migrate/v6.ts
src/snapshot/parse.ts
src/snapshot/serialize.ts
src/snapshot/types.ts
src/snapshot/validate.ts

<!-- done: 5 findings, files read: 12 -->
