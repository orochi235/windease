## A registration callback can claim a pending snapshot ID and leave a partial graft
- where: src/snapshot/graft.ts:109 (graft)
- scenario: A node.registered listener for the arriving workspace creates its usual editor child with the same ID as the saved editor. The next graft visit throws DuplicateNodeError after attaching the workspace and creating the listener's editor. The collision guarantee should cover this case or the graft should reconcile the listener-created node without leaving a partial import.
- evidence: read
- severity: medium
- size: design
- cause: destination IDs checked before callbacks with no reservation during registration
- confidence: sure

## An in-place restore can fail after wiping the store when a registration hook creates a saved child
- where: src/snapshot/deserialize.ts:54 (hydrate)
- scenario: A node.registered hook adds a workspace's standard tools child whenever that workspace appears. Restoring a snapshot containing that child first wipes the old workspace and registers a new one, triggering the hook. Registering the saved tools child then throws, leaving a partly restored workspace and skipping resetPublished.
- evidence: read
- severity: medium
- size: design
- cause: snapshot IDs are unprotected during synchronous registration callbacks
- confidence: sure

## Restore gives saved focus to a replacement node that reused the ID
- where: src/snapshot/deserialize.ts:84 (hydrate)
- scenario: An in-place registration listener rejects the saved focused editor by unregistering it and registering another focus-capable node at the same ID. The traversal already distinguishes replacement parents by lifecycle identity, but focus restoration looks up the ID alone and focuses the replacement.
- evidence: read
- severity: medium
- size: function
- cause: saved focus is restored without checking the registered node's identity
- confidence: sure

## Migrated group bounds omit the seam within the group
- where: src/snapshot/migrate/v5.ts:118 (splitGroupHints)
- scenario: In a saved v4 split, two horizontal children each have a 100px minimum width and their split uses an 8px gutter. The synthetic group tells the outer strip it can shrink to 200px, but the new inner strip needs 208px. With two finite width caps the group cap is also short by 8px. The error compounds across nested splits.
- evidence: read
- severity: medium
- size: function
- cause: composite main-axis bounds add child extents without the group's own gap
- confidence: sure

## Migrated split groups bypass the original container's drop and drag-out restrictions
- where: src/snapshot/migrate/v5.ts:237 (migrateToV5)
- scenario: A v4 recursive split has lock.accept and lock.dragOut set, with editors B and C under one branch of the saved split tree. After migration, that branch becomes an unlocked container. Moving B from the branch to another workspace or moving an external editor into the branch passes the store checks, which consult the immediate source and destination containers. Both moves were refused when B and C were direct children of the protected split.
- evidence: read
- severity: medium
- size: function
- cause: synthetic containers inherit arrange but omit accept and dragOut
- confidence: sure

## Migrating a split can re-enable pinning for panes inside a converted branch
- where: src/snapshot/migrate/v5.ts:254 (migrateToV5)
- scenario: A v4 recursive split opts out of pinning with allowsPinning: false. After migration setPinned still refuses panes directly under the strip but accepts panes reparented into a synthetic group. Those panes were subject to the same no-pinning policy before migration.
- evidence: read
- severity: low
- size: line
- cause: generated groups hardcode allowsPinning
- confidence: sure

## Loading later snapshot children can overwrite a tab selected by a registration observer
- where: src/snapshot/deserialize.ts:54 (hydrate)
- scenario: Restore a stack with show: 'dropped' and visible saved tabs A and B. An in-place registration listener selects A when A registers, using setActiveChild. That write clears the stack's populating flag. Registering saved tab B then runs the drop-arrival behavior and selects B, overriding the listener's selection even though B is part of the same restore.
- evidence: read
- severity: medium
- fix: src/store/store.ts, src/store/lifecycle.ts
- size: function
- cause: restoring saved children invokes the same stack activation as ordinary arrivals
- confidence: sure

## Snapshot children enter a replacement container installed on the same node
- where: src/snapshot/build-node.ts:64 (isLiveSnapshotContainer)
- scenario: A node.registered listener for a saved container removes its empty container capability and installs a different container on the same node. Hydrate or graft then adds the saved children to the new installation because it sees the same lifecycle machine and a container. This defeats the registration listener's rejection of the saved container while an equivalent replacement of the entire node skips those children.
- evidence: read
- severity: low
- fix: src/snapshot/deserialize.ts, src/snapshot/graft.ts, src/store/container.ts
- size: function
- cause: node identity is checked without the container installation's identity
- confidence: likely

## Mounted panes wrongly increase the admission cap of a flattened strict split
- where: src/snapshot/migrate/v5.ts:174 (migrateToV5)
- scenario: A v4 strict split is saved without a usable split tree and has two visible panes and one newly registered pane that has not been shown. Migration sets maxItems to three. The mounted pane is excluded from layout, so the migrated strip can admit a third visible pane through a drop where the strict split would refuse it. The higher cap is needed only when the saved visible layout already exceeds two.
- evidence: read
- severity: low
- size: line
- cause: cap calculation counts mounted nodes that layout excludes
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

<!-- done: 9 findings, files read: 11 -->
