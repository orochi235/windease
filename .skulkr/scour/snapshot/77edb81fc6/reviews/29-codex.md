## A mounted tab grafted into a show-dropped stack never gets selected when shown
- where: src/snapshot/graft.ts:106 (graft)
- scenario: Save a tab after registering it but before showing it. Graft it into an already populated stack configured with show: 'dropped' whose ContainerHost uses includeChild: child => child.lifecycle.state === 'visible'. Call showNode on the grafted tab. The old tab stays selected. Normal registration into the same filtered stack defers arrival selection until the mounted tab becomes visible, subject to an intervening selection change.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: graft calls selectArrival without the deferred registration callback
- confidence: sure

## Split migration permanently erases the second pane's fixed extent
- where: src/snapshot/migrate/v5.ts:155 (preserveFirstExplicitSize)
- scenario: Open a saved horizontal split with two visible panes, both fixed at 240px, then clear the first pane's size with patchPlacement. The legacy split now honors the second pane's 240px request. Migration permanently deletes that request while establishing first-pane precedence, so clearing the first request leaves two equally sized panes instead.
- evidence: read
- severity: medium
- size: design
- cause: a precedence rule between two active requests becomes a permanent placement deletion
- confidence: sure

## A hidden fixed-size pane makes migrated visible panes use unequal preferred widths
- where: src/snapshot/migrate/v5.ts:170 (restoreSplitSizing)
- scenario: Save a horizontal split in an 800px viewport with a 4px gutter and a 50/50 tree over two visible panes with preferred widths of 100px and 300px. A third, hidden pane omitted from the tree has placement.size.w of 200px. Migration sees the hidden pane's fixed width and skips setting equal shares. The strip sizes the visible pair from their preferred widths instead of dividing their 796px of available width equally.
- evidence: read
- severity: medium
- size: function
- cause: the explicit-size check includes panes outside the visible row
- confidence: sure

## Nested split migration loses the drag admission filter on generated drop targets
- where: src/snapshot/migrate/v5.ts:317 (migrateToV5)
- scenario: Save a recursive split whose config has accepts: false and whose tree has a nested seam. After migration, register drop targets for the rendered containers, including the generated group. A drop that targets the group can pass config admission even though the legacy split refused all drops. The root retains the filter, but the group becomes the destination for its panes and receives no filter.
- evidence: read
- severity: medium
- size: function
- cause: shared drop config is only assigned to the migrated root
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
