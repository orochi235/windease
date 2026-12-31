## Repeated in-place restores retain every intermediate lifecycle identity
- where: src/snapshot/deserialize.ts:81 (hydrate)
- scenario: Keep a JSX panel mounted and undo or redo layouts that all contain it. Its binding retains the original lifecycle in mountedLifecycle. Each restore makes the previous identity a WeakMap key whose strong value is the next identity. The retained first key therefore keeps the whole chain alive, and ownership checks traverse one link per restore. Memory and lookup work grow with restores even when the history size is bounded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forward-linked restore identities
- confidence: sure

## Legacy stack migration applies the fallback height to a pane beside a pixel-sized sibling
- where: src/snapshot/migrate/v5.ts:220 (migrateToV5)
- scenario: Load an old vertical stack with fill: false, defaultItemSize: 80, a 100px first pane (placement.size.h), and a second pane with no height hint in a 500px container. The old stack uses its explicit-size branch and gives the second pane the remaining 400px. Migration copies defaultItemSize to strip, whose unhintedAxis applies the 80px fallback even in the explicit-size branch, leaving 320px blank.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: different fallback rules for explicit-size rows
- confidence: sure

## A damaged v6 save can replace the live layout with a silently shortened tree
- where: src/snapshot/parse.ts:70 (parseSnapshot)
- scenario: An app removes a retired panel's record from a persisted v6 save and misses the ID in its parent's childOrder. The documented missing-child check should reject the save and preserve the live store. The parser instead treats the absent record as an omission from an old serializer, deletes the evidence before validation, and allows in-place hydrate to replace the store. A missing root similarly bypasses missing-root. The legacy repair is needed for released saves that omitted destroyed nodes, whereas serialize at v6 already filters those links.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: legacy missing-link repair applied to v6
- confidence: sure

## A legacy split saved before its panes are shown loses first-pane sizing precedence
- where: src/snapshot/migrate/v5.ts:153 (preserveFirstExplicitSize)
- scenario: Register two mounted panes with widths of 180px and 240px in a legacy recursive horizontal split and save before the first show or layout. Migration builds a pair from the mounted panes, but skips applying the pair's explicit-size precedence because neither pane is visible. Show both together and lay them out in an 800px container. The migrated strip draws widths of 180px and 240px. The original split's first layout would give the first pane 180px and the second 616px with the default 4px gutter. Both panes were waiting for the initial show, so there was no visible second pane whose existing width needed to be preserved at load.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sizing and tree reconstruction use different initial pane sets
- confidence: sure

## Migrating a legacy stack squeezes preferred heights that formerly overflowed
- where: src/snapshot/migrate/v5.ts:220 (migrateToV5)
- scenario: Load a vertical stack in a 500px-tall viewport with two panes that each prefer 300px, no stored pixel sizes, and no padding or gap. The legacy stack's preferred-size branch draws each pane at 300px and extends below the viewport. The migrated strip defaults to squeeze and scales both panes to 250px, shrinking existing content. The legacy explicit-size branch already squeezed when necessary, so preserving behavior depends on how the row obtained its sizes.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: design
- cause: legacy preferred-size overflow is lost at strategy conversion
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
<!-- done: 5 findings, files read: 12 -->
