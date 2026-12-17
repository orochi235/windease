## Hydrating a wide container can exceed the JavaScript argument limit
- where: src/snapshot/build-node.ts:79 (registerSnapshotTree)
- scenario: Serialize a flat container with enough children to exceed the engine's argument limit, such as a bulk-generated grid of 150,000 records on V8. Both deserialize and graft spread every child ID into one push call and throw a RangeError instead of restoring the tree.
- evidence: read
- severity: low
- fix:
- size: line
- cause: variadic push over an unbounded child list
- confidence: sure

## In-place hydration can overflow while clearing a tree that fresh hydration accepts
- where: src/snapshot/deserialize.ts:52 (hydrate)
- scenario: Load a deeply nested snapshot using the same one-child-per-level pattern as the snapshot depth regression test, then load an empty snapshot into that store. Fresh hydration walks the chain iteratively. Replacement calls unregisterNode on the old root, which recursively walks the chain in destroyBlockedBy even under lock suspension, then again in collectDescendants. A sufficiently deep tree throws a RangeError during the clear.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts, src/lock.ts
- size: function
- cause: recursive traversal during the replacement cascade
- confidence: sure

## Legacy cleanup leaves descendants of omitted destroyed nodes orphaned
- where: src/snapshot/parse.ts:30 (parseSnapshot)
- scenario: In a v4 store, register a root with a child and send destroy directly to the root's lifecycle while its child stays registered. The v4 serializer skips the destroyed root, retains the child with its original parentId, and still lists the root in rootIds. Migration removes the root ID but retains the unreachable child, so deserialize throws orphan-child instead of omitting the destroyed branch as current serialization does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: legacy dangling-link cleanup only filters forward links
- confidence: sure

## Grafting selects an arriving tab before its subtree is registered
- where: src/snapshot/build-node.ts:78 (registerSnapshotTree)
- scenario: Graft a visible group with saved children into an existing stack using show: 'dropped' and a ContainerHost includeChild filter that admits only nonempty groups. The root is registered with empty childOrder, so selectArrival sees a group that fails the filter. The children are registered afterward and arrival selection is never retried. The group is eligible in the final tree, but the old tab remains active.
- evidence: read
- severity: medium
- fix: src/snapshot/graft.ts, src/store/lifecycle.ts
- size: function
- cause: arrival selection runs before subtree assembly
- confidence: sure

## Migrated split groups retain stale pane limits after child hints change
- where: src/snapshot/migrate/v5.ts:239 (migrateToV5)
- scenario: Migrate a horizontal split with a nested vertical split containing two panes that each declare minSize.w = 200. Lower both panes' minimum widths to 100 with setHints and drag the outer seam. The synthetic group's own minSize.w remains 200, so the seam still stops there despite the current descendants fitting at 100.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/container-host/wire.ts
- size: design
- cause: derived descendant bounds are persisted as static group hints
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
