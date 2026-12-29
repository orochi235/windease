## In-place hydrate can keep a root registered by a strategy departure hook
- where: src/snapshot/deserialize.ts:72 (hydrate)
- scenario: Attach a ContainerHost with a stateful custom strategy whose depart hook registers a root for a replacement workspace when a child departs. Deserialize an empty snapshot into that store. Unregistering the old child's subtree invokes depart synchronously, and the new root survives because the loop copied rootIds before invoking the hook. Wholesale restore should leave the store empty. The ruled-out listener case is different because this strategy participant runs inside the mutation and can write to the store.
- evidence: read
- severity: medium
- size: function
- cause: restore walks a fixed root list while departure hooks can mutate the tree
- confidence: sure

## V4 split migration preserves gutter spacing but shrinks the draggable gutter
- where: src/snapshot/migrate/v5.ts:67 (stripConfigFor)
- scenario: Restore a legacy split configured with gutterSize 16. The panes still have a 16px gap, but the strip draws a 4px resize affordance centered on the end of the first pane. A press near the second pane's end of the old 16px gutter no longer starts a resize, even with the default 4px hit padding. Legacy split made the full configured gutter draggable.
- evidence: read
- severity: low
- fix: src/layout/strip/config.ts, src/layout/strip/strategy.ts, src/layout/strip/layout.ts
- size: design
- cause: gutterSize maps only to spacing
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

<!-- done: 2 findings, files read: 12 -->
