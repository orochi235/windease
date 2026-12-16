## A replacement node inherits the focus of a rejected snapshot record
- where: src/snapshot/deserialize.ts:84 (hydrate)
- scenario: An in-place node.registered listener rejects the saved focused pane by unregistering it and registering a different focus-capable pane with the same ID. After traversal, restoreFocus focuses the replacement even though the saved pane was rejected. Saved focus should be restored only to the original surviving record.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus target checked by ID alone
- confidence: sure

## A registration listener can cause a duplicate-ID throw halfway through graft
- where: src/snapshot/graft.ts:110 (graft)
- scenario: The saved subtree has a group and a child. A node.registered listener for the group supplies the child itself using the child's stable ID. The upfront collision check passed, but the next DFS registration throws DuplicateNodeError after the group has already attached. The walk should handle the observer-provided collision without throwing after mutation.
- evidence: read
- severity: medium
- fix: src/snapshot/deserialize.ts, src/snapshot/build-node.ts
- size: function
- cause: collision checks precede registration callbacks that can claim pending IDs
- confidence: sure

## Older saves can be rejected for links their own serializer left behind
- where: src/snapshot/validate.ts:56 (validateSnapshot)
- scenario: A v4 app destroys a child with lifecycle.send('destroy') and saves the store. The old serializer omitted the destroyed record but kept its ID in the parent's childOrder, and the old hydrate walk skipped that missing record. Current hydrate throws missing-child. The same regression applies to a directly destroyed root left in rootIds. The documented legacy read path needs to handle these previously loadable saves.
- evidence: read
- severity: medium
- fix: src/snapshot/parse.ts
- size: function
- cause: strict link validation applied without legacy link normalization
- confidence: sure

## Split migration drops container-wide drag restrictions
- where: src/snapshot/migrate/v5.ts:178 (migrateToV5)
- scenario: A v4 split container saves config.accepts: false to reject drag-and-drop, or an accepts.kinds allowlist to admit only panels. Both the flat fallback and nested conversion replace the root config with stripConfigFor's axis, fill, gap and optional cap. The migrated parent loses the filter and can now accept drops the host disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strategy migration replaces shared container configuration
- confidence: sure

## Migrated nested strip bounds omit the space occupied by their own seam
- where: src/snapshot/migrate/v5.ts:111 (splitGroupHints)
- scenario: Two side-by-side panes inside a migrated nested group each have a 100px minimum and the saved gutter is 16px. The group's outer resize floor is written as 200px, so its parent can shrink it below the 216px needed by both panes and their gutter. The main-axis ceiling is also 16px too small when both panes have finite maxima.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: aggregated main-axis hints omit the nested strip gap
- confidence: sure

## Validating a wide saved container repeatedly scans the same child order
- where: src/snapshot/validate.ts:42 (validateSnapshot)
- scenario: Hydrating or grafting a saved gallery with thousands of items under one grid searches the full child order separately for every child. This performs quadratic work on the calling thread. The second validation pass already builds per-container child sets and can support linear validation in both directions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: linear child-order search per membership
- confidence: sure

## Saved children can populate a replacement container installed by an observer
- where: src/snapshot/build-node.ts:66 (isLiveSnapshotContainer)
- scenario: During node.registered for an empty restored parent, a listener removes its container capability and installs a fresh container on the same node. The lifecycle machine survives both calls, so the snapshot guard treats the new container as the old one and registers the old container's saved children into it. The new installation should be respected as a replacement, just as replacing the entire node is.
- evidence: read
- severity: medium
- fix: src/store/container.ts, src/snapshot/deserialize.ts, src/snapshot/graft.ts
- size: function
- cause: container liveness tracks node identity but ignores installation identity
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

<!-- done: 7 findings, files read: 11 -->
