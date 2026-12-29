## Migrating a split with a capped sibling can leave part of the layout empty
- where: src/snapshot/migrate/v5.ts:145 (restoreSplitSizing)
- scenario: Load a v4 horizontal two-pane split at 600px with a 4px gutter, a 100px explicit width on the first pane and a 200px maximum width on the second. The old split gave the first pane 396px and the second 200px, clamping the seam against the second pane's maximum. The migrated strip gives them 100px and 200px and leaves 296px unused. Dropping the saved ratio does not account for the change because explicit sizing bypassed the ratio.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts, src/layout/resize.ts
- size: design
- cause: independent strip sizing replaces the split's paired clamp
- confidence: sure

## A v4 split saved after a null state reset loses its recursive layout
- where: src/snapshot/migrate/v5.ts:231 (migrateToV5)
- scenario: Reset a v4 recursive horizontal split with three visible panes using `setContainerState(id, null)` and save it. The old ContainerHost used `state ?? initialState(...)`, so null built the same A | (B | C) layout as an omitted state. Migration rebuilds that tree for undefined only. Null produces a flat A | B | C strip with different widths and seam scope.
- evidence: read
- severity: medium
- size: line
- cause: migration tests undefined where the old host tested nullish state
- confidence: sure

## Revealing the first migrated split pane can give both panes fixed widths
- where: src/snapshot/migrate/v5.ts:127 (preserveFirstExplicitSize)
- scenario: Save an initialized horizontal split with its first pane hidden and a 240px explicit width on each pane. Migration correctly preserves the visible second pane's 240px width on load. Then call `showNode` on the first pane. At 800px with a 4px gutter, the old split would give the first pane 240px and the second 556px. The migrated strip gives each 240px and leaves 316px empty. Keeping the second size while the first is hidden is necessary here, but its priority must change when the first becomes visible.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: one-time sizing precedence depends on lifecycle at load
- confidence: sure

## Migrating a legacy stack can replace leftover fill with a default height
- where: src/snapshot/migrate/v5.ts:184 (migrateToV5)
- scenario: Load a v4 vertical stack with `fill: false`, `defaultItemSize: 120`, two children, and a dragged height of 100px on the first. In a 600px container with no gap or padding, the old stack's explicit-size branch gave the second child the remaining 500px. Copying the options to strip makes its unhinted path apply the 120px default to the second child, leaving 380px empty.
- evidence: read
- severity: low
- fix: src/layout/strip/row.ts
- size: design
- cause: stack and strip apply defaultItemSize in different sizing modes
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
