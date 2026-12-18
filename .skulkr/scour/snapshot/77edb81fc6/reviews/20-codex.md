## A departure hook can leave extra roots behind after in-place hydration
- where: src/snapshot/deserialize.ts:51 (hydrate)
- scenario: Give the target a container host whose custom strategy depart hook registers a standalone root, for example a fallback workspace when a pane is removed. In-place hydration takes a copy of the old root IDs and unregisters those roots. Depart runs synchronously during child destruction and its successful store writes join the transaction. The newly registered root is outside the copied list and survives alongside the incoming snapshot, even when the incoming snapshot is empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: callback-capable teardown over a fixed root list
- confidence: sure

## Legacy split migration reverses pinned hidden siblings when their slots converge
- where: src/snapshot/migrate/v5.ts:303 (migrateToV5)
- scenario: A v4 split has child order [a, b, c, H1, H2], with H1 and H2 hidden and pinned at 3 and 4. Its saved tree is a beside a split of b and c, so migration leaves four direct children. Both pins clamp to 3 in placeRunRespectingPins. H1 wins that slot, H2 fills slot 2, and registration rewrites the pin values in the reversed order. The remaining pinned siblings should retain their relative order, with H1 at 2 and H2 at 3, as when the store removes siblings and runs preservePinsAfterRemoval.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent clamping of converging pin indices
- confidence: sure

## A v5 snapshot resaved through 1.0 can turn a legacy vertical stack into tabs
- where: src/snapshot/parse.ts:87 (parseSnapshot)
- scenario: Save a two-pane vertical stack in v0.9.0 and load and resave its store through v1.0.0, for example during a persisted-data upgrade before any UI mounts. The 1.0 hydrator leaves the legacy stack strategy ID and config in place, and its serializer writes version 5. Loading that file today skips the legacy stack mapping and interprets the node as a native tab stack, withholding one of the two panes. Loading the same original v4 file directly gives a vertical strip with both panes.
- evidence: read
- severity: medium
- fix: src/snapshot/migrate/v5.ts
- size: design
- cause: snapshot version cannot distinguish the two stack meanings
- confidence: sure

## Migrated split panes can leave a blank region when the flexible pane hits its cap
- where: src/snapshot/migrate/v5.ts:224 (migrateToV5)
- scenario: A legacy horizontal split is 800px wide, with a 4px gutter, a left pane requesting 240px and a right pane with maxSize.w of 400px. The legacy walk raises the left pane to 396px so the right pane can honor its cap and the pair fills the row. The migrated strip holds the left at 240px and caps the right at 400px, leaving 156px unused. This happens regardless of the saved ratio.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: strip sizing cannot compensate for a capped remainder beside a fixed pane
- confidence: sure

## Legacy split migration loses explicit size precedence before the first drag
- where: src/snapshot/migrate/v5.ts:205 (migrateToV5)
- scenario: Create a horizontal two-pane legacy split, give both panes a 240px placement width and save before any container state is persisted. The legacy strategy builds a default split from the children, so when measured at 800px with a 4px gutter, the first explicit width wins and the second pane takes 556px. Migration flattens the snapshot with both fixed widths intact, rendering 240px each and leaving 316px unused. A snapshot of the same layout with a persisted split tree gets the intended first-size precedence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-size precedence is applied only for persisted split trees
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

<!-- done: 5 findings, files read: 11 -->
