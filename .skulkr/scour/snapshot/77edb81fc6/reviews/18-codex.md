## Replacing a deeply nested store still overflows the call stack
- where: src/snapshot/deserialize.ts:52 (hydrate)
- scenario: Load a deeply nested serialized workspace with deserialize(snapshot), which registers the tree iteratively. Then load an empty workspace into that same Store with deserialize(store, emptySnapshot). Clearing the old root first recursively walks the entire old tree in destroyBlockedBy and collectDescendants, so sufficiently deep input that opened successfully throws RangeError when replaced.
- evidence: read
- severity: low
- fix: src/lock.ts, src/store/lifecycle.ts
- size: function
- cause: recursive teardown on the in-place hydration path
- confidence: sure

## A wide saved container can exceed the argument limit during hydration or graft
- where: src/snapshot/build-node.ts:79 (registerSnapshotTree)
- scenario: A broad container with many thousands of ordinary leaf records, such as a generated collection, serializes with an iterative walk and validates with an iterative walk. Loading it expands the whole child order into one push call, throwing RangeError once the engine's argument limit is reached. The iteration should be limited by the available heap.
- evidence: read
- severity: low
- size: line
- cause: variadic push of the full child order
- confidence: sure

## Snapshots written by released v5 serializers can fail the new v5 link checks
- where: src/snapshot/parse.ts:28 (parseSnapshot)
- scenario: In v2.5.0, directly send destroy to a registered pane's lifecycle machine and save its parent. The v5 serializer omits the destroyed pane but copies the parent's childOrder verbatim. Current deserialize or graft rejects that actual released snapshot with missing-child. A directly destroyed root similarly leaves a stale rootIds entry. The compatibility repair is gated to versions before v5, even though the released v5 writer produced the same stale links.
- evidence: read
- severity: medium
- fix: src/snapshot/types.ts, src/snapshot/serialize.ts
- size: design
- cause: a stricter link format reused the old writer's version
- confidence: sure

## Legacy cleanup leaves live descendants of omitted destroyed containers orphaned
- where: src/snapshot/parse.ts:29 (parseSnapshot)
- scenario: In v0.9.0, destroy a registered container through its lifecycle machine, leaving its live children registered, and save the whole store. The v4 serializer omits the destroyed container but writes each live descendant with its original membership. The reader filters references to the missing container out of rootIds and childOrder, then rejects the surviving child with orphan-child. The whole workspace should load with the destroyed branch omitted, as it would be in a current save.
- evidence: read
- severity: medium
- size: function
- cause: stale-link cleanup only filters forward references
- confidence: sure

## Migrating a split moves omitted pinned panes out of their held slots
- where: src/snapshot/migrate/v5.ts:264 (migrateToV5)
- scenario: Save a legacy split with childOrder [hidden, a, b], where hidden is pinned at 0 and the saved two-leaf tree covers visible panes a and b. Migration writes [a, b, hidden], and snapshot registration restores the pin at 2. A hidden pane's pin still holds its slot, and inserting it back at 0 would preserve the visible split's leaf order.
- evidence: read
- severity: medium
- size: function
- cause: omitted children are appended without considering their held positions
- confidence: sure

## Migrating a split loses the priority of the first pane's explicit size
- where: src/snapshot/migrate/v5.ts:224 (migrateToV5, convert)
- scenario: A v4 horizontal split has a 4px gutter and both leaves have placement.size.w set to 240. At 800px wide the old split gives the first pane 240px and the second the remaining 556px. Migration copies both explicit requests into a strip, which gives each pane 240px and leaves 316px unused. This changes a persisted pixel-size rule independently of the documented loss of split ratios.
- evidence: read
- severity: medium
- size: function
- cause: migration copies both pixel requests between strategies with different precedence
- confidence: sure

## Legacy split migration drops configured gutter travel limits
- where: src/snapshot/migrate/v5.ts:200 (migrateToV5)
- scenario: Load a v4 split saved with minRatio: 0.25 and maxRatio: 0.75. In the old split, a gutter drag stopped at the configured quarter-width boundaries even with no child size hints. The migrated strip has no corresponding restriction and can drag a pane to zero. The saved position may reset as documented, but this also removes the user's constraints on subsequent drags.
- evidence: read
- severity: low
- fix: src/layout/strip/config.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: migration translates initial layout settings and omits the independent resize limits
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
