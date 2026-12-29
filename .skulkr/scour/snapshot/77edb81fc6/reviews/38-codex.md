## A strategy departure hook can leave an extra root after in-place restore
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: Mount a ContainerHost for a parent whose custom strategy's depart hook registers a recovery root when a child is destroyed, then deserialize a snapshot over that store. Destroying the old child invokes depart synchronously through the store participant, and its registration commits with the restore. The recovery root was absent from the copied root list and survives even though the snapshot does not contain it. This is a strategy hook that can mutate inside the operation, as documented in docs/concepts.md, rather than a store listener or lifecycle observer.
- evidence: read
- severity: medium
- fix: src/store/participants.ts
- size: function
- cause: wholesale teardown runs mutation-capable departure hooks
- confidence: sure

## Split migration moves a pinned pane that remains under its original parent
- where: src/snapshot/migrate/v5.ts:326 (migrateToV5)
- scenario: Initialize a v4 split with child order [hidden, A, B] and pin visible A at index 1. The saved split tree contains A and B in that order because the hidden pane is absent from layout. Migration rebuilds the order as [A, B, hidden], preserving slots only for pins outside the tree. A still has the same parent and is now pinned at index 0. Keeping the hidden pane before A would preserve both A's held slot and the visible split order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: surviving direct leaves are excluded from pin slot preservation
- confidence: sure

## A destroyed pane flattens surviving perpendicular splits during migration
- where: src/snapshot/migrate/v5.ts:250 (migrateToV5)
- scenario: In v4, save a horizontal split of A and a vertical branch whose children are the vertical split of B and C, and pane D. Send destroy directly to D's lifecycle before saving. The old serializer omits D's record but retains its order link and the split state. Parsing recognizes and removes the dangling order link, yet migration finds D in the tree and falls back to a single flat row. A and the vertical B/C split can still be rebuilt by dropping the known omitted leaf and collapsing its now unary branch.
- evidence: read
- severity: medium
- fix: src/snapshot/parse.ts
- size: function
- cause: omitted child links are repaired without repairing legacy split state
- confidence: sure

## Legacy stacks with a default pane extent stop filling beside a fixed pane
- where: src/snapshot/migrate/v5.ts:185 (migrateToV5)
- scenario: Load a v4 stack saved with `fill: false, defaultItemSize: 80`, one pane dragged to `placement.size.h = 100`, and a second pane without a size or preferred height. Given 500 usable pixels, the old stack's explicit-size branch ignored defaultItemSize and gave the second pane 400px. The migrated strip's unhintedAxis uses defaultItemSize even in its explicit-size branch, giving the second pane 80px and leaving 320px empty. The ruled scenario uses a preferred size and does not take this fallback.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: legacy and current defaultItemSize rules differ beside stored sizes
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

<!-- done: 4 findings, files read: 12 -->
