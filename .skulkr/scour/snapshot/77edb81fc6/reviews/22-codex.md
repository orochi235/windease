## Migrating a legacy split drops its container drop policy
- where: src/snapshot/migrate/v5.ts:205 (migrateToV5)
- scenario: A v4 split zone saves `config.accepts: { kinds: ['panel'] }` to exclude other node kinds. Both the flat and tree conversions replace the entire config with axis, fill, gap and an optional capacity. After restoring the zone, the drop engine no longer sees its kind filter and can admit a kind the host excluded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: split conversion replaces shared container options
- confidence: sure

## Legacy split conversion reverses hidden pinned siblings when their slots shrink
- where: src/snapshot/migrate/v5.ts:303 (migrateToV5)
- scenario: Save a legacy horizontal split with three visible leaves, the last two in a nested split, followed by two hidden children pinned at slots 3 and 4. Conversion reduces the root order to four entries. Both saved pins get clamped to slot 3 by `placeRunRespectingPins`. The first hidden child wins it and the second drops into slot 2. Hydration then adopts those reversed slots as the new pins. The two surviving pins should retain their relative order at slots 2 and 3.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clamping held indices independently after collapsing siblings
- confidence: sure

## Migrated split groups keep obsolete outer size limits after a leaf changes its hints
- where: src/snapshot/migrate/v5.ts:274 (migrateToV5, convert)
- scenario: Restore a horizontal legacy split whose right side is a vertical split with two panes capped at 280px wide. Migration gives the synthetic right group a 280px width cap. When the host calls `setHints` to raise both pane caps to 400px, the outer seam still stops at 280px because the strip reads the group's copied hints. The legacy split derived the subtree cap from the current leaf hints on each layout and drag.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/container-host/state.ts
- size: design
- cause: derived subtree bounds persisted as independent node hints
- confidence: sure

## Migrated split seams discard explicit resize limits
- where: src/snapshot/migrate/v5.ts:224 (migrateToV5)
- scenario: A legacy split with `minRatio: 0.25` and `maxRatio: 0.75` keeps both panes at roughly a quarter of the available extent even when a user drags hard against either side. After migration, the saved ratio may reset as documented, but subsequent seam drags can shrink an unconstrained pane below a quarter. Neither the root strip nor the generated nested strips carry those resize limits.
- evidence: read
- severity: medium
- fix: src/layout/strip/config.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: migration discards configured seam limits along with the saved ratio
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

<!-- done: 4 findings, files read: 11 -->
