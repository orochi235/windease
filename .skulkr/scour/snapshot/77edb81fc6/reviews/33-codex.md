## Migrating an uninitialized recursive split flattens panes that have yet to be shown
- where: src/snapshot/migrate/v5.ts:231 (migrateToV5)
- scenario: Register three children under a v4 recursive split, save before calling showNode or initializing strategy state, then hydrate and show the children. Migration excludes all three mounted children from initialSplitTree and produces one flat strip with three equal shares. The legacy strategy's first layout after the same show calls builds A beside a nested split of B and C. With a zero gutter, the migrated widths are thirds where the recursive layout gives a half and two quarters. The absent state should be rebuilt with the pending panes represented.
- evidence: read
- severity: medium
- fix: src/snapshot/migrate/v5.ts
- size: function
- cause: mounted children excluded from default tree reconstruction
- confidence: sure

## Snapshot cloning breaks URL-valued container config
- where: src/snapshot/serialize.ts:49 (serializeNode)
- scenario: Use a URL as a custom container option, as src/reconcile.test.ts does with config.tiles, then save that store for in-memory undo or JSON export. structuredClone cannot preserve URL objects and can throw DataCloneError on Node. The snapshot should retain the URL value in memory and let JSON encoding write its href, as it does for Date values and their JSON representation. The parsing clone has the same issue for supplied in-memory snapshots.
- evidence: read
- severity: medium
- fix: src/snapshot/parse.ts
- size: function
- cause: snapshot cloning omits URL handling supported by store config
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

<!-- done: 2 findings, files read: 12 -->
