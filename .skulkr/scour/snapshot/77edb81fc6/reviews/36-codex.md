## A strategy departure hook can leave an extra root after in-place restore
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: A store has a container with a visible child, saved strategy state, and an attached ContainerHost. Its custom strategy's depart hook registers an independent root through a closure over the store and returns the state. Restoring an empty snapshot destroys the child and synchronously invokes the hook, but the new root is absent from the already-copied root list and survives the restore. The restriction on structural writes from event listeners does not cover this in-transaction strategy participant. The empty snapshot should leave an empty tree.
- evidence: read
- severity: medium
- size: function
- cause: root list captured before teardown participants finish
- confidence: sure

## Migrated legacy stacks can shrink the remaining pane beside a saved pixel size
- where: src/snapshot/migrate/v5.ts:186 (migrateToV5)
- scenario: A legacy vertical stack uses `fill: false, defaultItemSize: 120` and has two panes in a 500px body with no gaps. The first has a saved 100px height from a resize and the second has no size or preferred height. The legacy stack's explicit-size branch gives the second pane the remaining 400px. The migrated strip gives it 120px and leaves 280px unused, because strip applies the fallback in its unhinted sizing path even beside a pixel request.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: copied fallback option with different explicit-row semantics
- confidence: sure

## Migration squeezes a legacy stack's preferred heights when they exceed the viewport
- where: src/snapshot/migrate/v5.ts:186 (migrateToV5)
- scenario: Save a legacy vertical stack with two panes each preferring 300px, neither with a stored height or a minimum. In a 400px body with zero gaps the old stack lays out two 300px panes. The migrated strip lays out two 200px panes, because the migration takes strip's default squeeze mode. The legacy layout's requested heights should carry over.
- evidence: read
- severity: medium
- size: function
- cause: legacy preferred-height overflow mapped to strip squeeze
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
