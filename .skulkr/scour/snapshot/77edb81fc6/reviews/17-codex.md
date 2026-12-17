## A legacy save can fail to load if a destroyed container still had children
- where: src/snapshot/parse.ts:30 (parseSnapshot)
- scenario: In the v4 store, directly send `destroy` to a container's lifecycle, as the current destroyed-container snapshot test does, then save. The v4 serializer skips the destroyed container but still serializes its live children with that parent ID. The migration filters references to absent nodes out of child orders and roots, but leaves those children's dangling memberships in place. Validation throws `orphan-child` instead of loading the surviving tree.
- evidence: read
- severity: medium
- fix: src/snapshot/parse.ts
- size: function
- cause: legacy cleanup only follows links from parent to child
- confidence: sure

## A grafted subtree is tested for stack selection before its children exist
- where: src/snapshot/build-node.ts:78 (registerSnapshotTree)
- scenario: Attach a host to a `show: 'dropped'` stack with an `includeChild` filter that admits containers with content, such as `({ container }) => !!container?.childOrder.length`. Graft a visible group with children. Root registration tests the filter against an empty child order, so it skips selecting the group. The descendants make the group eligible within the same transaction, but arrival selection is never retried and the previous tab remains active.
- evidence: read
- severity: medium
- fix: src/snapshot/graft.ts, src/store/lifecycle.ts
- size: function
- cause: arrival selection runs before subtree registration completes
- confidence: sure

## Migrated split gutters lose their configured resize limits
- where: src/snapshot/migrate/v5.ts:200 (migrateToV5)
- scenario: Save a legacy split with `minRatio: 0.25, maxRatio: 0.75` to keep its two panes usable. The migration uses a strip with no equivalent limits, so after loading the user can drag the seam past either saved bound. The saved divider position can reset as documented while the configured limits on future drags still apply.
- evidence: read
- severity: medium
- fix: src/snapshot/migrate/v5.ts, src/layout/strip/config.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: migration discards the configured divider travel bounds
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
<!-- done: 3 findings, files read: 11 -->
