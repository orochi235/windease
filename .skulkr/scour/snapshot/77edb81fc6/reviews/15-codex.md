## Registration observers can make a restore throw after it has already changed the store
- where: src/snapshot/deserialize.ts:54 (hydrate)
- scenario: In-place deserialize a saved parent with a child whose ID a synchronous node.registered listener registers itself when the parent arrives, for example to supply default content. The snapshot validates, the old workspace is removed, and registering the saved child then throws DuplicateNodeError. Later roots never load. Resolve conflicts with observer-created nodes without aborting after the wipe.
- evidence: read
- severity: medium
- fix: src/snapshot/graft.ts
- size: function
- cause: pending snapshot IDs remain unreserved across registration callbacks
- confidence: sure

## Saved focus transfers to a replacement that rejected the saved node
- where: src/snapshot/deserialize.ts:84 (hydrate)
- scenario: A saved focusable node was focused. The target's node.registered listener unregisters it and installs a different focusable node with the same ID, as the supported registration-replacement sequence permits. Hydrate focuses the replacement even though the saved instance was rejected. Restore saved focus only when the original registration survived.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus restoration checks the ID without checking the registered instance
- confidence: sure

## Split migration allocates no room for a nested group's gutter in its size bounds
- where: src/snapshot/migrate/v5.ts:108 (splitGroupHints)
- scenario: Restore a legacy horizontal split whose right side is another horizontal split with two panes that each have a 100px width floor and a 12px gutter. The migrated right group advertises a 200px floor, so an outer seam drag can shrink it to 200px even though its two children and gutter require 212px. The same missing gutter in the finite cap leaves the children 12px short of their combined maximum. Include the inner gutter in the group's main-axis bounds.
- evidence: read
- severity: medium
- fix: src/snapshot.test.ts
- size: function
- cause: group bounds sum child extents alone
- confidence: sure

## Split migration lets nested panes escape their saved drag-out lock
- where: src/snapshot/migrate/v5.ts:237 (migrateToV5)
- scenario: Restore a v4 split with lock.dragOut enabled and three panes in a nested tree. Before migration all three panes have the locked split as their immediate parent. Afterward the nested leaves have a synthetic strip as their immediate parent, and moving one to an unlocked destination succeeds because moveNode checks dragOut on that synthetic parent. Carry the saved drag-out restriction into the synthetic parents.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: migration reparents leaves without preserving the source-parent lock
- confidence: sure

## Snapshot metadata can change type when saved as documented JSON
- where: src/snapshot/serialize.ts:49 (serializeNode)
- scenario: A caller stores a Date in a panel's free-form meta to track when its document opened. The snapshot keeps a Date when passed directly to deserialize, but the snapshot guide's JSON.stringify and JSON.parse path silently restores a string. Make the JSON-safe restriction explicit and enforce it at the serialization boundary, or give the value a consistent persisted representation.
- evidence: read
- severity: low
- fix: src/snapshot/types.ts, src/guide/09-02-snapshot.stories.mdx
- size: design
- cause: structured cloning accepts values outside the JSON data model
- confidence: sure

## Split migration re-enables pinning for panes moved into synthetic groups
- where: src/snapshot/migrate/v5.ts:254 (migrateToV5)
- scenario: Save a three-pane legacy split after calling setAllowsPinning(root, false). On restore, calling setPinned on the leaf that stays directly under the old root still throws, while the same call on either nested leaf succeeds because its synthetic parent has pinning enabled. Preserve the old container's opt-out for the panes regrouped by migration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: synthetic groups hardcode allowsPinning to true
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
