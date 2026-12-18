## In-place hydration can keep a root created during teardown
- where: src/snapshot/deserialize.ts:51 (hydrate)
- scenario: Attach a ContainerHost to a root with strategy state and a child. Have the strategy's depart hook register a root in the same store when that child leaves, then deserialize an empty snapshot into the store. The cascade calls depart during the mutation, so the new root is created after the wipe copies rootIdsTruth. Hydration commits with that root still present instead of replacing the tree with the empty one.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: wholesale restore uses ordinary departure hooks over a fixed list of roots
- confidence: sure

## A focused pane moved into a hidden container loses focus on snapshot round-trip
- where: src/snapshot/deserialize.ts:61 (hydrate)
- scenario: Focus a visible pane, move it into an already hidden container with moveNode, and save. Move settlement keeps the focus, so the snapshot records a matching focusedId and focused machine state. Validation accepts it, but restoreFocus refuses a hidden ancestor and hydration returns with null focus. The move and restore paths should enforce the same focus rule.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: move settlement preserves focus that restoration refuses
- confidence: sure

## A hidden first pane makes split migration erase the visible pane's fixed size
- where: src/snapshot/migrate/v5.ts:151 (preserveFirstExplicitSize)
- scenario: In v4, drag a horizontal split gutter to persist the tree, give both leaves explicit widths, then hide the first before saving. The old layout looks up explicit sizes in visible items, so the second pane still uses its own width. Migration looks up both saved records regardless of visibility and deletes the visible pane's width. In the migrated strip it fills the available width instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit-size priority ignores the visibility of the saved leaves
- confidence: sure

## Split migration reverses hidden pinned siblings when their held slots contract
- where: src/snapshot/migrate/v5.ts:303 (migrateToV5)
- scenario: Save a v4 split whose childOrder is [a, b, c, h1, h2], with a nested split over b and c and hidden h1 and h2 pinned at 3 and 4. Converting b and c to one group leaves four slots. Both old pins request slot 3 after clamping, so h1 wins and h2 is put before h1. Hydration then records the reversed pin order. The surviving pins should keep their relative order as they do when child order contracts in the store.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: individual pin clamping collapses distinct held slots into one
- confidence: sure

## Synthetic split groups retain size limits after the panes they came from change
- where: src/snapshot/migrate/v5.ts:274 (migrateToV5)
- scenario: Load a v4 horizontal split whose right side is a vertical split with one child capped at 280px wide. Migration assigns that cap to the synthetic group. Remove the capped child or remove its maxSize hint, then drag the outer seam. The synthetic group still stops at 280px even though the remaining children can grow. The old split read bounds from its current items.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/node.ts
- size: design
- cause: descendant-derived bounds are persisted as intrinsic group hints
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
