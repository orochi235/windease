## An indexed graft can throw after attaching a move-locked subtree
- where: src/snapshot/graft.ts:95 (graft)
- scenario: Save a subtree whose root panel has lock.move, then graft it into another store with an explicit at index. Registration restores the root's move lock and attaches the subtree before reorderInParent checks that lock and throws. The store keeps the appended subtree and a retry hits duplicate IDs. The graft should either finish at the requested index or refuse before registering any nodes.
- evidence: read
- severity: medium
- size: function
- cause: indexed graft preflights the parent lock only
- confidence: sure

## Indexed graft can erase the saved grid cell
- where: src/snapshot/graft.ts:95 (graft)
- scenario: Serialize a panel assigned to a grid cell, then graft it at index 0 into a grid with an existing child. The root is appended with its original placement, but reorderInParent clears placement.cell when the index changes. The same graft without at keeps the cell. The graft contract restores root placement and should preserve the assigned cell independently of the requested childOrder index.
- evidence: read
- severity: medium
- size: function
- cause: graft uses a user reorder to set the initial child index
- confidence: sure

## Hydrate can wipe the target before rejecting a tree its validator accepts
- where: src/snapshot/deserialize.ts:71 (hydrate)
- scenario: Import a snapshot that omits an auxiliary root from rootIds and lists that root's child before the root in nodes. Validation admits unlisted roots and reaches the child from its parent. After clearing the destination, hydrate reaches the child first in its fallback loop and throws unreachable-node, leaving the old tree gone. An admitted auxiliary root should be visited before any of its descendants regardless of record order.
- evidence: read
- severity: medium
- size: function
- cause: fallback iterates every record instead of visiting unlisted roots
- confidence: sure

## Split migration can erase broken parent-child links before validation
- where: src/snapshot/migrate/v5.ts:145 (migrateToV5)
- scenario: Import a v4 split whose childOrder and state list a panel whose membership was omitted when the saved tree was edited. The set comparison accepts the split and conversion supplies the missing membership. Validation then passes and in-place hydrate replaces the destination with a snapshot that should have failed the bidirectional-link check. The same set comparison can erase a repeated childOrder entry when conversion rebuilds the list.
- evidence: read
- severity: medium
- fix: src/snapshot/parse.ts, src/snapshot/validate.ts
- size: function
- cause: migration rewrites structural links before validating the original tree
- confidence: sure

## Split migration discards gutter widths and shared container settings
- where: src/snapshot/migrate/v5.ts:126 (migrateToV5)
- scenario: Restore a valid legacy split configured with gutterSize: 12 and accepts: false. The root receives only axis and fill, so its original 12-pixel gap is lost and its drop filter disappears. Generated nested groups also lose the original gutter width, and the flat fallback also replaces the whole config. Strip can represent the gutter as gap and the root can still honor shared settings such as accepts.
- evidence: read
- severity: medium
- size: function
- cause: migration replaces config with axis and fill
- confidence: sure

## A legacy vertical split with deferred state restores horizontally
- where: src/snapshot/migrate/v5.ts:108 (migrateToV5)
- scenario: Save a vertical split with two registered panes before its layout host initializes strategy state. The saved config specifies direction: 'vertical' and state is absent. The flat fallback ignores the direction and places the panes side by side; the old strategy would have initialized them one above the other.
- evidence: read
- severity: medium
- size: line
- cause: fallback hardcodes horizontal instead of consulting legacy direction
- confidence: sure

## Hydrate drops focus when the focused node ID is an empty string
- where: src/snapshot/deserialize.ts:85 (hydrate)
- scenario: Create a focus-capable node with asNodeId(''), focus it, then serialize and restore it. The serializer writes focusedId as the empty string, but hydrate skips restoreFocus and leaves the node blurred. The empty string is a valid ID at the public constructor and null is the serialized no-focus value.
- evidence: read
- severity: low
- size: line
- cause: truthiness check on a nullable ID
- confidence: sure

## Multi-focus validation misses a second focused node after an empty ID
- where: src/snapshot/validate.ts:118 (validateSnapshot)
- scenario: An imported document marks the node with ID '' focused, followed by a node with ID 'editor' also marked focused. The first ID is stored in focusedSeen, but the truthiness check fails on the second record and allows the conflicting document through. Validation should reject both focus claims before changing the store.
- evidence: read
- severity: low
- size: line
- cause: truthiness check on a nullable ID
- confidence: sure

## The public snapshot type describes supported legacy versions as errors
- where: src/snapshot/types.ts:37 (SerializedStore)
- scenario: A caller using the exported type's API docs to decide whether to discard a saved v4 snapshot is told a version mismatch throws. Both deserialize and graft accept v2 through v4 and migrate them. The docs should distinguish the current output format from the supported input versions.
- evidence: read
- severity: low
- size: line
- cause: stale version behavior in the public type documentation
- confidence: sure

## Skipping a destroyed node can leave dangling links in the exported snapshot
- where: src/snapshot/serialize.ts:25 (serializeNode)
- scenario: Use the lifecycle destroy event as the subtree test does on child 'a', then save its surviving parent or the full store. The walk skips 'a' but still writes its ID in the parent's childOrder, so the saved snapshot fails to load with missing-child. The whole-store path can also leave descendants of 'a' orphaned, or leave a destroyed root's ID in rootIds. Omitting destroyed nodes should produce a self-consistent forest.
- evidence: read
- severity: medium
- size: design
- cause: serialization filters node records independently of tree links
- confidence: sure

## A legacy split tree that omits a hidden pane loses its nested layout
- where: src/snapshot/migrate/v5.ts:122 (migrateToV5)
- scenario: In v4 start with three visible panes and a fourth hidden, then drag a gutter so the initialized split state is saved. The old host initialized the split state from visible items only, so its valid nested tree covers three panes while childOrder includes all four. Migration interprets the hidden pane as an invalid tree and replaces the nested layout with a horizontal row. It should preserve the saved topology and keep the hidden pane available.
- evidence: read
- severity: medium
- size: function
- cause: migration assumes legacy strategy state covers hidden children
- confidence: sure

## Hydration silently accepts contradictory focus records
- where: src/snapshot/validate.ts:115 (validateSnapshot)
- scenario: Import a v5 snapshot whose node 'editor' is marked focused and whose focusedId names another focus-capable node 'sidebar'. Validation sees only one focused record, then hydrate focuses 'sidebar' and silently discards the other claim. A missing or non-focusable focusedId likewise passes the validator. Both representations should agree or the inconsistency should be reported before in-place replacement.
- evidence: read
- severity: low
- fix: src/snapshot/deserialize.ts, src/snapshot/graft.ts
- size: function
- cause: validation checks the per-node focus markers in isolation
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
