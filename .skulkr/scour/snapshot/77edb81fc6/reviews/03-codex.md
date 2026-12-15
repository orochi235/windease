## Grafting a move-locked subtree at an index throws after attaching it
- where: src/snapshot/graft.ts:95 (graft)
- scenario: Set `lock.move` on a panel, serialize it as a subtree, and graft it into an unlocked dock with `{ at: 0 }`. Registration restores the move lock and attaches the subtree. The subsequent reorder throws LockedError, leaving the subtree in the dock even though graft failed. The permission check must happen before attaching anything.
- evidence: read
- severity: medium
- size: function
- cause: reorder's source lock is checked after registration
- confidence: sure

## Grafting with an index preserves a saved grid cell only when no reorder is needed
- where: src/snapshot/graft.ts:94 (graft)
- scenario: Save a panel with placement `{ cell: { col: 1, row: 0 } }` and graft it with `{ at: 0 }`. Into an empty grid it keeps its saved cell. Into a grid with a single unpinned child it appends, reorders to zero, and loses the cell through `releaseCell`. Graft documents restoring the root placement, so incidental differences in the destination's child order should not determine whether that placement is restored.
- evidence: read
- severity: medium
- size: function
- cause: graft uses the user reorder operation for initial insertion
- confidence: sure

## Snapshotting a destroy transition can produce dangling node IDs
- where: src/snapshot/serialize.ts:70 (serialize)
- scenario: Capture a snapshot synchronously in a `node.transitioned` listener when an unregistered panel transitions to `destroyed`. The store emits the transition before unlinking the panel. Serialize omits the panel but copies its parent's childOrder verbatim, and deserialize rejects the exported snapshot for a missing child. A root destroyed in the same sequence leaves a dangling root ID. The subtree serializer also copies those child orders verbatim.
- evidence: read
- severity: medium
- size: function
- cause: destroyed-node filtering does not extend to structural references
- confidence: sure

## Legacy split migration discards the configured gutter size
- where: src/snapshot/migrate/v5.ts:44 (stripConfigFor)
- scenario: Save a v4 split configured with `gutterSize: 12`, including a nested split. The old strategy reserves 12 pixels for each separator. Migration replaces the config on every strip without transferring that value to the equivalent strip gap, changing both pane extents and the seams after reload. The documented loss of ratios does not require losing the gutter.
- evidence: read
- severity: medium
- size: function
- cause: replacement config carries only axis and fill
- confidence: sure

## A vertical legacy split without a built tree migrates to a horizontal strip
- where: src/snapshot/migrate/v5.ts:108 (migrateToV5)
- scenario: Configure a v4 split root with `direction: 'vertical'` and save two children before the first layout has initialized strategy state. The old initialState builds a vertical split, but the no-state migration hardcodes axis x. The restored children sit side by side instead of one above the other. The same fallback loses the configured direction in single-leaf snapshots that later acquire another pane.
- evidence: read
- severity: medium
- size: function
- cause: fallback ignores legacy direction config
- confidence: sure

## A strict legacy split accepts a third pane after migration
- where: src/snapshot/migrate/v5.ts:126 (migrateToV5)
- scenario: Restore a v4 split with two panes and `recursive: false`. The old split strategy rejects a drop that would bring the count to three. The replacement strip has no `maxItems` cap and accepts that same drop, losing the saved binary dock limit.
- evidence: read
- severity: medium
- size: function
- cause: legacy capacity option is discarded
- confidence: sure

## Migrating a nested split lets an outer seam resize a locked pane
- where: src/snapshot/migrate/v5.ts:153 (migrateToV5)
- scenario: In a horizontal split A | (B above C), give B `lock.resize` and save the layout. The old outer gutter lists A, B and C in its affects list, so B blocks the resize. The migrated root seam sees A and a generated unlocked group, with no reference to B. Widening that group changes B's width despite the saved lock.
- evidence: read
- severity: medium
- size: design
- cause: generated groups hide descendant resize locks from the outer seam
- confidence: sure

## Legacy split migration can hide a broken parent-child link from validation
- where: src/snapshot/migrate/v5.ts:145 (migrateToV5)
- scenario: A v4 snapshot has a split container listing two leaves in both its childOrder and split state, but one leaf's membership still points at a deleted parent. Migration replaces the leaf's parentId before validation. Hydrate then accepts and attaches the orphan, although the same broken link in a v5 snapshot is rejected. Checking the original links before reparenting would catch the corrupt snapshot.
- evidence: read
- severity: medium
- size: function
- cause: migration rewrites membership before checking the original bidirectional links
- confidence: sure

## Snapshotting a claiming transition can export an orphaned membership
- where: src/snapshot/serialize.ts:69 (serialize)
- scenario: When a panel moves between containers, a synchronous `node.transitioned` listener captures the layout at transit `claiming`. The panel has already been removed from the source childOrder but still names that source as its parent. The full snapshot saves the inconsistent links and cannot be loaded. Serialization should capture a consistent state or reject the capture before returning an unusable snapshot.
- evidence: read
- severity: medium
- size: design
- cause: serialization can read truth between the two halves of a move
- confidence: sure

## Editing nested JSON in a saved snapshot can mutate the live store
- where: src/snapshot/serialize.ts:24 (serializeNode)
- scenario: Serialize a grid, then change a nested track entry in the saved container config to prepare a variant for later use. The returned config points at the live config, so changing it also changes the current store without invoking its config setter or emitting a change. Strategy state is also returned by reference, and nested placement or metadata is shared through shallow copies.
- evidence: read
- severity: medium
- size: function
- cause: snapshot payloads alias mutable live data
- confidence: sure

## Old vertical stacks hydrate as tab stacks and display only one pane
- where: src/snapshot/migrate/v5.ts:104 (migrateToV5)
- scenario: Load a v4 snapshot of two panes using the legacy vertical `stackStrategy` with default options. It stores strategy ID `stack`. Migration only handles `split`, so the current registry resolves `stack` to the tab strategy, which withholds one of the two panes. The documented replacement is a vertical strip with fill enabled and the saved compatible options.
- evidence: read
- severity: high
- size: function
- cause: legacy and current strategies share an ID but have different semantics
- confidence: sure

## A synthetic group ID can block grafting a legacy snapshot with otherwise unique IDs
- where: src/snapshot/migrate/v5.ts:128 (migrateToV5)
- scenario: Graft a v4 subtree rooted at `z` with a nested split on branch 1 into a store that already has an unrelated node called `z:s1`. None of the saved IDs collide. Migration invents `z:s1` because its reserved set contains only IDs in the snapshot, then graft rejects the invented collision. Migration can choose a different synthetic ID while still preserving every saved ID.
- evidence: read
- severity: medium
- fix: src/snapshot/graft.ts, src/snapshot/parse.ts
- size: function
- cause: synthetic ID allocation does not account for the graft destination
- confidence: sure

## In-place hydrate can retain an extra root added by an unregister listener
- where: src/snapshot/deserialize.ts:47 (hydrate)
- scenario: An app has a `node.unregistered` listener that creates a default workspace when the last root closes. Hydrate a nonempty saved workspace into that store. The old root is removed and the listener registers a default root, which is absent from the captured teardown list. Hydrate then installs the saved workspace alongside that extra root. If the default uses an ID in the snapshot, registration throws after teardown has already changed the store.
- evidence: read
- severity: medium
- size: design
- cause: wholesale replacement exposes intermediate removal to synchronous mutation listeners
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

<!-- done: 13 findings, files read: 11 -->
