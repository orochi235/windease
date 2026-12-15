## Grafting a move-locked subtree at an index throws after attaching it
- where: src/snapshot/graft.ts:95 (graft)
- scenario: Set `move: true` on a member, save it with `serialize(store, { root })`, and graft it into an accepting, arrange-unlocked container with `{ at: 0 }` → registration restores the move lock before `reorderInParent` checks it. The call throws with the entire subtree left attached, and a retry hits a duplicate ID. A rejected graft should leave the target intact.
- evidence: read
- severity: high
- size: function
- cause: incoming move lock checked after registration
- confidence: sure

## Indexed graft drops a saved grid cell when the insertion moves the root
- where: src/snapshot/graft.ts:95 (graft)
- scenario: Save a grid pane with placement `cell: { col: 1, row: 1 }`, then graft it into a grid with an existing unpinned child and `{ at: 0 }` → the append-then-reorder implementation clears the restored cell, so the pane auto-flows. The saved placement should travel with the pane as documented, just as it does when graft appends.
- evidence: read
- severity: medium
- size: function
- cause: insertion implemented as a cell-clearing reorder
- confidence: sure

## Hydration can reject an admitted extra root after replacing the live tree
- where: src/snapshot/deserialize.ts:71 (hydrate)
- scenario: Save a tree with a child that was registered before its current parent (move it from an earlier container), then omit that parent's ID from `rootIds` while leaving both nodes in the snapshot. Validation admits the unlisted parent as an extra root. The restoration loop sees its child first and throws `unreachable-node` after wiping the target. It should restore the extra root before visiting its children regardless of the node array order.
- evidence: read
- severity: medium
- size: function
- cause: restoration scans all nodes before visiting all roots
- confidence: sure

## Split migration discards a saved gutter width that strip supports
- where: src/snapshot/migrate/v5.ts:126 (migrateToV5)
- scenario: Load a v4 binary split saved with `gutterSize: 12` → its new strip has no `gap`, so the 12-pixel separation disappears. Strip supports that distance directly as `gap`, including for each nested split that used the original container's gutter.
- evidence: read
- severity: medium
- size: function
- cause: strip config replaces all legacy options
- confidence: sure

## A stateless vertical split reloads horizontally
- where: src/snapshot/migrate/v5.ts:108 (migrateToV5)
- scenario: Save a v4 split with `direction: 'vertical'` and two children before any seam is dragged. The legacy strategy could derive its layout from config without persisting state. Hydrate falls back to axis `x` and turns the vertical pair sideways. With no persisted split direction to prefer, migration should honor the configured direction.
- evidence: read
- severity: medium
- size: function
- cause: fallback hardcodes the default axis
- confidence: sure

## Split migration masks a duplicate child entry before validation
- where: src/snapshot/migrate/v5.ts:75 (treeMatchesChildren)
- scenario: In a saved v4 two-pane split whose state contains leaves `a` and `b`, duplicate `a` in the persisted child order to get `['a', 'a', 'b']` → the set comparison accepts the tree, and conversion replaces the child order with `['a', 'b']` before duplicate validation runs. The equivalent bad order in a regular container is rejected before in-place hydrate wipes the target.
- evidence: read
- severity: low
- size: line
- cause: set conversion hides duplicate children
- confidence: sure

## Whole-store snapshots change node array order after a save and restore
- where: src/snapshot/serialize.ts:69 (serialize)
- scenario: Register roots `left` and `right` and then add a child to `left`. A whole-store snapshot writes `[left, right, child]`. Saving after hydration writes `[left, child, right]` with the same tree and values, so the guide's `JSON.stringify` history equality check treats them as different. A snapshot of an unchanged layout should have stable ordering across a round trip.
- evidence: read
- severity: medium
- size: function
- cause: serialization uses insertion order and hydration uses tree order
- confidence: sure

## Hydration accepts conflicting focus fields and focuses the wrong pane
- where: src/snapshot/validate.ts:115 (validateSnapshot)
- scenario: In a typed snapshot with focused pane `a`, edit `focusedId` to point to another focus-capable pane `b` while leaving the per-node states in place → validation accepts it, then the builder blurs both panes and hydration focuses `b`. The file declares two different focus answers. It should fail validation before replacing an existing store.
- evidence: read
- severity: low
- size: function
- cause: focus validation ignores the top-level focused ID
- confidence: sure

## The serialized store API docs incorrectly say older versions throw
- where: src/snapshot/types.ts:38 (SerializedStore)
- scenario: A caller loading a v4 saved layout follows this type's documented version behavior and treats the file as unsupported, even though `deserialize` explicitly migrates v2 through v4. The type docs should identify which versions migrate and which throw.
- evidence: read
- severity: low
- fix: src/guide/09-02-snapshot.stories.mdx
- size: line
- cause: version documentation predates migration
- confidence: sure

## A snapshot taken on a destroy transition contains a dangling node ID
- where: src/snapshot/serialize.ts:70 (serialize)
- scenario: A persistence listener saves the store on the documented `node.transitioned` event, and the user closes a pane with `unregisterNode` → the synchronous destroy transition fires after the pane becomes destroyed but before its ID is removed from its parent's order. Serialization omits the pane while retaining its ID, so reloading the save throws `missing-child`. A destroyed root similarly leaves `rootIds` pointing at an omitted record.
- evidence: read
- severity: medium
- size: function
- cause: destroyed records filtered without filtering their references
- confidence: sure

## A registration listener can disable pinning and make graft throw after attachment
- where: src/snapshot/graft.ts:97 (graft)
- scenario: Graft a saved pinned pane into a container whose synchronous `node.registered` listener disables pinning when a new pane arrives. Graft decides to restore the pin from the parent record it read before registration, then `setPinned` checks the current record and throws `pinning-not-allowed`. The subtree remains attached. It should land without a pin, as when the destination already disallows pinning.
- evidence: read
- severity: low
- size: line
- cause: stale parent record used for the pinning decision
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

<!-- done: 11 findings, files read: 11 -->
