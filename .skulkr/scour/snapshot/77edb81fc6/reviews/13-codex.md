## A listener that supplies a saved child makes graft throw after attaching the root
- where: src/snapshot/graft.ts:109 (graft)
- scenario: A synchronous node.registered listener populates a newly grafted group with its default child, using the same stable child ID as the saved group. The preflight runs before the listener, so graft attaches the group, the listener registers the child, and the subsequent snapshot registration throws DuplicateNodeError. The group and listener-created child remain attached even though graft failed.
- evidence: read
- severity: medium
- fix: src/snapshot/deserialize.ts
- size: design
- cause: ID preflight does not cover later registration callbacks
- confidence: sure

## In-place hydration can focus a replacement for a saved node that was skipped
- where: src/snapshot/deserialize.ts:82 (hydrate)
- scenario: A node.registered listener rejects a restored group by unregistering it and registers an alternate focus-capable panel with the saved focused child's ID elsewhere. Hydration skips the rejected group's saved children, then focuses the alternate panel by ID. A skipped snapshot record should not confer focus on a different live record.
- evidence: read
- severity: low
- size: function
- cause: focus restoration checks ID without registration identity
- confidence: sure

## Migrating a nested split opens its protected children to moves
- where: src/snapshot/migrate/v5.ts:237 (migrateToV5)
- scenario: Load a saved recursive split with lock.dragOut enabled on the split container. Before migration it directly parents every pane and refuses attempts to move any of them out. Migration moves the nested panes under a synthetic group that lacks dragOut, so moveNode can move a nested pane to another container while an otherwise identical top-level pane is still blocked.
- evidence: read
- severity: medium
- size: function
- cause: synthetic parents inherit seam locks but lose the original move-out policy
- confidence: sure

## A migrated strip's outer seam can shrink a nested pane below the room its children need
- where: src/snapshot/migrate/v5.ts:111 (splitGroupHints)
- scenario: Migrate a horizontal split containing a nested horizontal split with two 100px minimum-width children and a 12px gutter. The synthetic group's width floor is 200px, so its outer seam lets it shrink to 200px while the inner strip needs 212px to fit those two floors and its gutter. Finite caps have the same missing gutter in the other direction, preventing the inner panes from reaching their available caps together.
- evidence: read
- severity: medium
- size: function
- cause: nested bounds omit the interior gutter
- confidence: sure

## Legacy snapshots can retain links to destroyed nodes that their own serializer omitted
- where: src/snapshot/parse.ts:23 (parseSnapshot)
- scenario: In v4, destroy a leaf through its public lifecycle machine and save the store. The v4 serializer at 38902093 skips the destroyed node but copies its parent's childOrder verbatim. The current parser passes that old order through, so validateSnapshot rejects the saved workspace with missing-child instead of restoring its surviving panes. The same old serializer can write a missing-root reference when the destroyed node is a root.
- evidence: read
- severity: low
- size: design
- cause: legacy parsing does not account for the old serializer's stale destroyed-node links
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

<!-- done: 5 findings, files read: 11 -->
