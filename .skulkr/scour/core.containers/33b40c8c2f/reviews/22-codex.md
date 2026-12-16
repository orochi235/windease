## Collapse policies see inconsistent parent and child records during a projected move
- where: src/collapse.ts:141 (resolveCollapseFor)
- scenario: Give a strip a collapse policy that keeps its sole child open by checking `getNode(parentId)?.container?.childOrder.length` and collapses other empty panes. Drag an empty pane from another strip into this empty strip. Admission supplies the receiving strip as `parentId`, but the reader filters departures without inserting the arrival. The policy sees zero children during admission and one after commit, so it can choose different extents for the same proposed layout. Reading the pane itself also still reports its old parent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/layout-node-adapter.ts, src/split.ts
- size: design
- cause: prospective collapse receives a parent override without a matching tree projection
- confidence: sure

## A collapse policy can still see a group that the projected departure dissolves
- where: src/collapse.ts:109 (resolveCollapseFor)
- scenario: Put an empty inspector beside an auto-unsplitting two-tab group in a strip. Give the inspector a collapse policy that keeps it open while `getNode(tabGroupId)` exists. Drag one tab out of the group into the surrounding strip. The projected child order replaces the group with its surviving tab, but a lookup by the old group ID still returns the live group. The inspector stays open in the preview and collapses once the drop removes that group. The same stale lookup is possible for an auto-pruned wrapper supplied in the departure set.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: the projected reader updates child references without removing dissolved records
- confidence: sure

## The drop config type accepts a cell requirement that the host silently ignores
- where: src/container-config.ts:43 (DropConfig)
- scenario: Configure a grid with `drop: { cell: false, fit: 'refuse' }`. The exported type accepts the explicit cell requirement, but both React registration paths only set `requireCell` when cell selection is enabled. A drop can therefore take the ordinary insertion path without satisfying the configured requirement. The same inert option is accepted when `cell` is omitted.
- evidence: read
- severity: low
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: the type permits a cell-only option without enabling cell selection
- confidence: sure

## Drop admission scans hidden descendants that never reach canAccept
- where: src/collapse.ts:67 (emptyContainer)
- scenario: Enable `collapse()` and hover a drop over a strip containing a single nested tool pane with many hidden children, such as tools toggled off through a View menu. The admission projection calls `resolveLiveCollapse` on that pane on each pointer move. The emptiness scan visits all its hidden children even though the destination still hands the strategy only a constant number of items. The work grows with the hidden child count.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/store/lifecycle.ts, src/store/move/settle.ts
- size: design
- cause: hover-time collapse derives visibility by rescanning child order
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 4 findings, files read: 6 -->
