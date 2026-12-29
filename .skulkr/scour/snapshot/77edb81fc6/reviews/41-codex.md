## A departure hook can leave an extra root in an in-place restore
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: Attach a ContainerHost for a custom strategy with saved state and a depart hook that registers a new root with a fresh ID when its pane is destroyed. Deserializing an empty snapshot into that store cascades through the old pane and calls the hook inside the transaction. The loop visits only the original root IDs, so the new root survives and the restore commits a nonempty store. A departure hook runs as a transaction participant, unlike the post-commit listeners in the ruled case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement teardown runs mutation-capable hooks
- confidence: sure

## Migrating a fixed-height legacy stack can leave its flexible pane short
- where: src/snapshot/migrate/v5.ts:185 (migrateToV5)
- scenario: Save a legacy vertical stack configured with fill: false and defaultItemSize: 150, with a 100px fixed-height pane and a second pane with neither a size nor a preferred height. In a 500px viewport the old stack gives the second pane 400px because one explicit height switches the entire stack to its explicit-size allocator. After migration the strip gives it 150px and leaves 250px empty. The converted strip applies defaultItemSize beside an explicit size, where the old stack ignored that option.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: legacy mixed-size stacks and strips apply defaults in different modes
- confidence: sure

## Removing one legacy split pane can flatten unrelated surviving seams
- where: src/snapshot/migrate/v5.ts:250 (migrateToV5)
- scenario: In a v4 store, persist a split tree that puts A beside a vertical B/C pair, then unregister A and save. The v4 unregister path removes A from childOrder and leaves container.state intact, and the v4 serializer saves that state. On load the unmatched A leaf forces the whole migration into the flat default horizontal strip. The vertical B/C seam still described by the saved tree should survive pruning A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a stale leaf invalidates the entire split tree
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

<!-- done: 3 findings, files read: 12 -->
