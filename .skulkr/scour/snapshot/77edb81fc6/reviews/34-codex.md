## Hiding every pane in a migrated lazy split branch leaves a blank tile
- where: src/snapshot/migrate/v5.ts:301 (migrateToV5)
- scenario: Save an untouched recursive horizontal split with visible panes A, B, and C before any gutter drag, so its v4 snapshot has no saved split state. After migration, hide B and C from the application's View menu. The generated group containing B and C stays visible and keeps its half of the outer strip. The v4 host rebuilt the unstored split from visible children on each layout, so A filled the entire container in that sequence.
- evidence: read
- severity: medium
- fix: src/snapshot/migrate/v5.ts, src/layout/strip/layout.ts
- size: design
- cause: visibility of a generated group is independent of its panes
- confidence: sure

## The second fixed size cannot take effect when the first pane is hidden later
- where: src/snapshot/migrate/v5.ts:142 (preserveFirstExplicitSize)
- scenario: Save an initialized horizontal split with A fixed at 240px and B fixed at 180px while both are visible. Load it and hide A. On v4, explicitForLeaf reads only the current layout items, so the stored tree uses B's 180px and leaves the rest blank. Migration correctly makes B flexible while A is visible, but deletes B's width permanently, so B instead stretches when A is subsequently hidden. The ruled case concerns the second pane filling while the first explicit extent is active. Here that extent ceases to apply after load.
- evidence: read
- severity: low
- fix: src/snapshot/migrate/v5.ts, src/layout/strip/layout.ts
- size: design
- cause: conditional sizing precedence implemented as permanent placement deletion
- confidence: sure

## A synchronous strategy departure hook can invalidate hydrate's fixed root list
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: Restore into a store with old roots A and B. A has a live ContainerHost, saved strategy state, and a pane whose custom strategy depart hook closes a companion root B by calling unregisterNode(B). While tearing down A, the hook runs and removes B. Hydrate still tries to unregister B from the copied root list, throws an unknown-node error, and rolls back the load. A hook that opens a new root instead leaves that root in a successful load. The ruling about event listeners still holds. This path uses the synchronous strategy participant invoked by observeLifecycle before commit. The structural writes in a depart hook are exercised by src/store.participants.test.ts, including removal and registration of another container.
- evidence: read
- severity: medium
- size: design
- cause: root list captured before reentrant structural teardown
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
