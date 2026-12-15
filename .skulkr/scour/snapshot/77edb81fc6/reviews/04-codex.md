## Indexed graft throws after registering a move-locked subtree
- where: src/snapshot/graft.ts:95 (graft)
- scenario: Serialize a member with lock.move set, unregister it, then graft it into an unlocked dock with { at: 0 }. Registration preserves the root's move lock and appends the whole subtree, then reorderInParent throws LockedError even if the requested index is already the append slot. The attached IDs remain occupied and retry fails with DuplicateNodeError. The indexed graft should either place the restored subtree or refuse before attaching it.
- evidence: read
- severity: high
- fix:
- size: function
- cause: the post-registration reorder checks the incoming root's lock after the transaction has mutated the store
- confidence: sure

## Indexed graft erases the saved grid cell when the root changes index
- where: src/snapshot/graft.ts:95 (graft)
- scenario: Save a workspace root that occupies an explicitly assigned grid cell, then use the README's graft with { at: 0 } into a grid with an existing unpinned child. The snapshot preserves rootPlacement.cell and registration installs it, but reorderInParent clears it when moving the root from the appended slot to index 0. Without at the same saved placement keeps its cell. Graft promises that the root's placement travels with it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: graft uses a live reorder that clears cell placement as a side effect
- confidence: sure

## A pinned graft changes an arrange-locked parent without force
- where: src/snapshot/graft.ts:97 (graft)
- scenario: Save a normally pinned child and graft it without at into a parent with allowsPinning and lock.arrange. Graft bypasses the arrange preflight and then forces setPinned, permanently reserving the child's new slot. The append is allowed under accept, but establishing a pin is an arrangement and should require force or be refused before mutation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the arrange preflight covers explicit indexes but omits pin restoration
- confidence: sure

## Legacy axis stacks hydrate as tab stacks and hide panes
- where: src/snapshot/migrate/v5.ts:101 (migrateToV5)
- scenario: Reopen the legacy v2 stack fixture in src/snapshot.test.ts with its two children shown, using today's built-in strategy registry. Normalization restores the child links but leaves strategyId 'stack'. Today's stack displays one active tab and withholds the other pane. The saved axis stack needs the strip strategy with fill and its original axis to continue showing both panes.
- evidence: read
- severity: high
- fix:
- size: function
- cause: the migration handles the removed split strategy but misses the removed axis stack and its reused strategy ID
- confidence: sure

## Grafting a valid legacy split can collide on an ID absent from the saved snapshot
- where: src/snapshot/migrate/v5.ts:97 (migrateToV5)
- scenario: Graft a v4 split rooted at z with a nested split on its right into a store that already contains z:s1. All IDs actually saved in the snapshot are free in the target. Migration nevertheless proposes z:s1 for the nested group, causing graft's duplicate check to reject a snapshot that could attach using z:s1_2.
- evidence: read
- severity: medium
- fix: src/snapshot/graft.ts, src/snapshot/parse.ts
- size: function
- cause: the generated-ID allocator reserves snapshot IDs only
- confidence: sure

## Legacy split migration can erase a broken parent link before validation
- where: src/snapshot/migrate/v5.ts:145 (migrateToV5)
- scenario: In the v4 split fixture from src/snapshot.test.ts, change leaf b's membership.parentId to a deleted container while leaving b in z's childOrder and split tree. The leaf-set check still succeeds and conversion rewrites the bad link. An in-place hydrate then wipes the target and accepts this snapshot, although ordinary bidirectional validation must reject the same bad relationship.
- evidence: read
- severity: medium
- fix: src/snapshot/parse.ts
- size: function
- cause: split migration reassigns memberships before checking the original bidirectional links
- confidence: sure

## Hydration of an admitted unlisted root depends on node array order
- where: src/snapshot/deserialize.ts:71 (hydrate)
- scenario: Remove a container's ID from rootIds in a typed snapshot but keep its child links intact. Put its child before it in nodes. validateSnapshot admits the unlisted container as an additional root and reaches its child, but hydrate encounters the child first and throws unreachable-node after wiping the target. Putting the root first succeeds. Hydrate should discover all admitted additional roots before treating any child as unreachable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the fallback loop tests children before it has visited all validated roots
- confidence: sure

## Hydration accepts contradictory records of focus
- where: src/snapshot/validate.ts:115 (validateSnapshot)
- scenario: In a typed snapshot with two focusable nodes, mark A focused and B blurred, but set focusedId to B. The at-most-one check passes and hydrate restores B. If focusedId instead names a deleted node, hydrate silently drops A's focus. The two serialized fields should agree or the inconsistent input should be rejected before the target is wiped.
- evidence: read
- severity: medium
- fix: src/snapshot/deserialize.ts
- size: function
- cause: validation counts node focus flags and restoration independently trusts the store-level ID
- confidence: sure

## Serialization leaves snapshot config and state attached to the live store
- where: src/snapshot/serialize.ts:24 (serializeNode)
- scenario: Capture a stack with a plain config object, then set the saved snapshot's config.activeId to a different child before importing it elsewhere. This mutates the live stack's config with no store change event. The same alias exists for strategy state and nested members of placement, hints, activity and meta. A captured snapshot should be editable without changing the source store.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: serialization reuses config and state references and makes only shallow copies of other bags
- confidence: sure

## The serialized store type documentation says supported legacy versions throw
- where: src/snapshot/types.ts:36 (SerializedStore)
- scenario: A caller following the exported type's documentation expects a version-4 file to fail on the version mismatch and uses that failure to trigger migration. Both deserialize and graft accept version 4 and migrate it automatically. The exported documentation should describe the accepted legacy range.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale documentation predates the version migration path
- confidence: sure

## Serializing from a destruction event writes references to omitted nodes
- where: src/snapshot/serialize.ts:70 (serialize), src/snapshot/serialize.ts:93 (serializeSubtree)
- scenario: A host saves in a node.transitioned listener when a child becomes destroyed during unregisterNode. detachAndRemove emits that event before removing the child from the parent's order. Both serializers skip the destroyed record but copy its ID into the saved parent's childOrder, so loading the save throws missing-child. The full-store form likewise keeps a destroyed root in rootIds. Excluding destroyed nodes must also exclude the references to them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: record filtering and reference collection use different sets of live IDs
- confidence: sure

## Standalone restore applies legacy root placement locks it promises to ignore
- where: src/snapshot/parse.ts:36 (parseSnapshot)
- scenario: Pass the v3 rootPlacement.locked subtree fixture from src/snapshot.subtree.test.ts to deserialize instead of graft. The standalone root should ignore its old parent-relative placement, but parse folds locked into the node's intrinsic lock. Move is filtered out on the root, while resize and destroy survive and block later operations.
- evidence: read
- severity: low
- fix: src/snapshot/graft.ts
- size: function
- cause: parsing folds root placement into node locks before it knows whether the root will regain membership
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

<!-- done: 12 findings, files read: 11 -->
