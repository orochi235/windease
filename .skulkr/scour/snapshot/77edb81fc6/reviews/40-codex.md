## A strategy departure hook can leave an extra root after in-place restore
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: A mounted custom strategy's depart hook registers a new root with a distinct ID when one of its panes is destroyed. In-place deserialize calls that hook synchronously while unregistering the old roots, so the new root is absent from the copied root list and survives alongside the snapshot's roots. The earlier ruling applies to event listeners. Strategy departure hooks run inside the operation as transaction participants, and src/store.participants.test.ts exercises registration from one.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/participants.ts
- size: design
- cause: wholesale replacement invokes departure hooks during a fixed root sweep
- confidence: sure

## Showing a pane before saving a legacy split can erase its existing nested layout
- where: src/snapshot/migrate/v5.ts:115 (childrenOutsideTree)
- scenario: In v4, arrange a split with A beside a vertical B/C pair while D is hidden, then show D and save without dragging a gutter again. The old ContainerHost continues using the persisted tree, which still names A, B and C. Migration sees visible D outside that tree and flattens all four into one row, losing the vertical B/C pair. The saved branches can still be rebuilt while keeping D as an extra child, as migration already does if D stays hidden through the save.
- evidence: read
- severity: medium
- size: function
- cause: visible children omitted from saved state invalidate otherwise coherent branches
- confidence: sure

## Revealing a migrated split pane can leave both panes fixed and the row partly empty
- where: src/snapshot/migrate/v5.ts:127 (preserveFirstExplicitSize)
- scenario: Save a legacy horizontal split whose tree names A and B, with A hidden and fixed at 100px and B visible and fixed at 200px. Migrate and show A in a 600px container with a 4px gutter. The migration keeps both explicit widths, so the strip uses 100px and 200px and leaves 296px empty. Once both panes were visible, the legacy split would honor A's 100px and give B the remaining 496px. B's size must still be usable while A is hidden.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: migration resolves explicit-size precedence only at load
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
