## A departing strategy can leave a root behind during an in-place restore
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: A mounted custom strategy with defined container state registers a root through its captured store when its first child departs. Restoring a snapshot with different IDs calls the strategy's depart hook during the old root's cascade, after hydrate has copied rootIds. The fresh root commits alongside the saved roots, though in-place restore promises wholesale replacement. This callback is a synchronous strategy participant, so the ruling about deferred unregister listeners does not apply. If the hook instead unregisters a later root in the copied list, hydrate reaches that missing ID and rolls back the load.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: whole-tree replacement uses callback-bearing removal over a fixed root list
- confidence: sure

## Split migration moves a pinned pane that stays under the same parent
- where: src/snapshot/migrate/v5.ts:333 (migrateToV5)
- scenario: A legacy recursive split has childOrder [hidden, A, B, C], with A pinned at index 1 and the visible split tree A | (B | C). Loading migrates the order to [A, groupBC, hidden], and A now holds index 0. The order [hidden, A, groupBC] keeps A's saved slot without changing the visible split or its parent. Only pins on panes outside the split tree are considered when restoring held slots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held-slot restoration excludes direct leaves represented in the split tree
- confidence: sure

## A hidden pane expands a migrated strict split's drop capacity
- where: src/snapshot/migrate/v5.ts:257 (migrateToV5)
- scenario: A legacy recursive:false split has two visible panes in its saved tree and a third registered pane that was hidden when the tree was built. Migration sets maxItems to 3. The drag engine passes visible prospective items to strip, so it accepts an external pane as the third visible pane. The legacy drag controller counted every non-destroyed child and the strict strategy rejected that drop. The larger render capacity lets the saved hidden pane be shown later, but should not admit a new pane into the already full pair.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: one capacity controls both rendering saved panes and admitting new panes
- confidence: sure

## Restoring a wide container repeatedly copies its growing child order
- where: src/snapshot/build-node.ts:76 (registerSnapshotTree)
- scenario: Loading a saved grid with 11,000 direct children registers each child with an append that copies every sibling already restored. This copies about 60 million child IDs synchronously before deserialize or graft returns. Restoring the already validated child order in a batch would avoid quadratic work on wide layouts.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts, src/store/move/order.ts
- size: design
- cause: one immutable child-order append per saved child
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
