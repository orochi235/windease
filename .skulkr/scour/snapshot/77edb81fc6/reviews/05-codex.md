## Grafting a move-locked root at an explicit index throws after attaching it
- where: src/snapshot/graft.ts:95 (graft)
- scenario: Save a move-locked panel with serialize, remove it, and graft it under an unlocked dock with { at: 0 }. Registration restores the panel's move lock and appends the subtree. reorderInParent then throws LockedError, even if 0 is already its index. The rejected graft leaves the subtree attached, so retrying with force now fails on duplicate IDs.
- evidence: read
- severity: medium
- size: function
- cause: restored source lock checked after registration
- confidence: sure

## Explicit graft indices can discard a saved grid cell
- where: src/snapshot/graft.ts:95 (graft)
- scenario: Save a grid child with placement.cell = { col: 2, row: 0 } and graft it into a sufficiently wide grid with other children. With { at: 0 }, registration appends it and the subsequent reorder clears cell if it moves, so the child flows into a different cell. Omitting at preserves cell. The documented graft placement restore should carry the cell in either call.
- evidence: read
- severity: medium
- size: function
- cause: insertion routed through a reorder that releases cell placement
- confidence: sure

## Hydrate can reject an unlisted root's child after clearing the target
- where: src/snapshot/deserialize.ts:71 (hydrate)
- scenario: Import a v5 snapshot with rootIds empty and nodes ordered as child then its unparented container, with both links correct. validateSnapshot admits the unlisted container as an extra root and reaches both nodes, but hydrate sees the child first and throws unreachable-node. In the in-place overload the old store has already been removed. Putting the container first succeeds with exactly the same tree.
- evidence: read
- severity: medium
- size: function
- cause: catch-up traversal depends on node array order
- confidence: sure

## Split migration discards the saved direction when the tree state is absent
- where: src/snapshot/migrate/v5.ts:109 (migrateToV5)
- scenario: Save a v4 split configured with { direction: 'vertical' } before it has stored a tree. The old strategy builds its first tree with that option. Hydrating the snapshot now produces an x-axis strip, putting the same panes side by side instead of stacking them vertically.
- evidence: read
- severity: medium
- size: function
- cause: fallback hardcodes the axis instead of using legacy config
- confidence: sure

## Split migration drops pane spacing even though strip supports it
- where: src/snapshot/migrate/v5.ts:43 (stripConfigFor)
- scenario: Open a v4 split with gutterSize: 12 and a valid two-leaf tree. Its migrated strip has gap undefined, which lays the panes out with zero space between them. The same spacing can be represented with gap: 12, including in nested groups where the old gutter size applied to every seam.
- evidence: read
- severity: medium
- size: function
- cause: replacement config drops the legacy gutter extent
- confidence: sure

## Nested split migration bypasses the old container's drag-out lock
- where: src/snapshot/migrate/v5.ts:153 (migrateToV5)
- scenario: Restore a v4 split whose container has lock.dragOut and whose right branch contains two panes. Before migration either pane is a direct child of the locked split, so a move out throws. After migration each is a direct child of a newly minted unlocked group, and moveNode lets the pane leave for another root.
- evidence: read
- severity: medium
- size: function
- cause: new immediate parents omit the old parent's drag-out restriction
- confidence: sure

## Split migration can erase broken parent-child links before validation
- where: src/snapshot/migrate/v5.ts:65 (treeMatchesChildren)
- scenario: Import a v4 split that lists two children and has both as tree leaves, but one child has no membership after an incomplete edit. With the child omitted from rootIds, migration assigns it new membership before validateSnapshot runs. The malformed snapshot loads and silently attaches the node where the same broken link in a v5 snapshot is rejected.
- evidence: read
- severity: low
- size: function
- cause: tree matching verifies IDs without checking their original memberships
- confidence: sure

## Migrating a subtree can cause a graft collision with an ID absent from the save
- where: src/snapshot/migrate/v5.ts:97 (migrateToV5)
- scenario: A target already has z:s1, for example from an earlier migrated layout whose split root was removed after its group was moved elsewhere. Graft a legacy split rooted at z with a nested branch at path 1 and with all original IDs free. Migration mints z:s1 without looking at the destination and graft throws DuplicateNodeError instead of minting the next available group ID.
- evidence: read
- severity: low
- fix: src/snapshot/parse.ts, src/snapshot/graft.ts
- size: function
- cause: migration ID allocation only reserves IDs from the snapshot
- confidence: sure

## Hydrate drops focus when the focused ID is an empty string
- where: src/snapshot/deserialize.ts:85 (hydrate)
- scenario: Register a focusable node with asNodeId(''), focus it, then deserialize the output of serialize. The snapshot's focusedId is the empty string, but hydrate skips restoration and returns a blurred node with null focusedId.
- evidence: read
- severity: low
- size: line
- cause: truthiness check treats an accepted ID as absent
- confidence: sure

## An empty-string ID can bypass snapshot multi-focus validation
- where: src/snapshot/validate.ts:118 (validateSnapshot)
- scenario: A persisted snapshot contains two nodes marked focused, with the first having the valid ID asNodeId(''). Validation stores that ID in focusedSeen, then treats it as absent when it sees the second focused node. Swapping the nodes makes validation reject the same snapshot.
- evidence: read
- severity: low
- size: line
- cause: truthiness check ignores the first focus marker's empty ID
- confidence: sure

## Snapshot validation accepts contradictory focus representations
- where: src/snapshot/validate.ts:115 (validateSnapshot)
- scenario: Import a persisted snapshot edited so focusedId points to tab B, while tab A still has focus.state 'focused' and B remains explicitly blurred. It passes validation because only one node is marked focused, then hydrate silently focuses B. Validation should catch the contradiction between the snapshot's two focus representations before in-place replacement.
- evidence: read
- severity: low
- fix: src/snapshot/deserialize.ts, src/snapshot/graft.ts
- size: function
- cause: focus validation counts node flags without checking the store-level ID
- confidence: sure

## Serializing during a destroy event produces dangling tree references
- where: src/snapshot/serialize.ts:70 (serialize)
- scenario: A persistence listener serializes on node.transitioned for lifecycle 'destroyed'. unregisterNode emits that event while the destroyed child is still in its parent's childOrder, or the destroyed root is still in rootIds. serialize omits the destroyed node but retains its ID in the tree links, so the saved snapshot fails hydrate with missing-child or missing-root.
- evidence: read
- severity: medium
- size: function
- cause: node filtering is applied without corresponding tree link filtering
- confidence: sure

## Editing a serialized configuration also mutates the live store
- where: src/snapshot/serialize.ts:24 (serializeNode)
- scenario: Save a strip with config { gap: 4 }, narrow the snapshot's config to that object shape, then set gap to 12 before using the snapshot for a second workspace. The original strip's config changes immediately as well, with no store event or record replacement. Container state is likewise shared by reference.
- evidence: read
- severity: medium
- size: function
- cause: snapshot reuses mutable config and state objects from truth
- confidence: sure

## SerializedStore's API docs misstate the version rejection rule
- where: src/snapshot/types.ts:38 (SerializedStore)
- scenario: A caller decides whether to pass a v4 save to deserialize based on the type's public documentation, which says a version mismatch throws instead of migrating. The reader accepts versions 2 through 4 and migrates them to v5.
- evidence: read
- severity: low
- size: line
- cause: documentation predates the reader's supported migration range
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

<!-- done: 14 findings, files read: 11 -->
