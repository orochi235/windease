## Repeated restores retain every intermediate lifecycle identity while a JSX binding stays mounted
- where: src/snapshot/deserialize.ts:79 (hydrate)
- scenario: Keep a declarative Panel mounted and repeatedly undo and redo snapshots that contain it. The binding keeps its original lifecycle in mountedLifecycle.current. Each restore adds an old-to-new WeakMap entry whose value strongly holds the next key, so holding the original lifecycle retains the full chain, and followsSnapshotRestore walks the whole chain on each ownership check. Retained identities and check time grow with the number of restores instead of staying bounded per binding.
- evidence: read
- severity: medium
- fix: src/snapshot/deserialize.ts
- size: design
- cause: strong values form a forward chain from a retained key
- confidence: sure

## Split migration can erase a broken parent-child link before validation
- where: src/snapshot/migrate/v5.ts:248 (migrateToV5)
- scenario: A hand-edited v4 snapshot moves pane C to another root by updating C's membership and adding it to that root's order, but leaves C in the original split's order. If A and B still form a usable split tree, migration drops C from savedChildren and writes a new order containing just A and B. Validation accepts the snapshot even though its saved parent-child links disagreed. The stale strategy-state reference can be pruned independently of validating the actual childOrder.
- evidence: read
- severity: low
- fix: src/snapshot/parse.ts, src/snapshot/validate.ts
- size: function
- cause: migration filters inconsistent structural links before validation
- confidence: sure

## Showing a hidden first split pane can leave both panes fixed
- where: src/snapshot/migrate/v5.ts:153 (preserveFirstExplicitSize)
- scenario: Save a horizontal v4 split with a persisted A/B tree and widths A=200 and B=250 while A is hidden. Migration keeps both widths so B's width is honored on load. Show A in an 800px container. The strip now requests both widths and leaves 346px unused after the 4px gutter. The legacy split would give A priority at 200px and let B take the other 596px. The load-time visibility check preserves the initial state but cannot preserve the priority when both panes become visible.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: design
- cause: one-time migration of visibility-dependent sizing priority
- confidence: sure

## In-place hydration copies the shrinking root list once per old root
- where: src/snapshot/deserialize.ts:70 (hydrate)
- scenario: Replace a store containing thousands of independently registered root panes, as when loading a different saved workspace into an existing store. The teardown repeatedly removes the first root, and each unregister copies the entire remaining root list. A full replacement does quadratic array work before installing even an empty snapshot, so load time grows disproportionately with the size of the old workspace.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: design
- cause: bulk teardown uses one immutable root-order edit per root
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
