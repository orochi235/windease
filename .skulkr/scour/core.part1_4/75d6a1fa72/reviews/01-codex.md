## The strategy registry rejects the documented strip registration
- where: src/layout-types.ts:177 (StrategyRegistry)
- scenario: Register the built-in strip with the documented `<StrategyRegistryProvider strategies={{ strip: stripStrategy }}>`, or give its equivalent map to `ContainerHost`. The registry and provider require `LayoutStrategy<unknown, string, unknown>`, but `stripStrategy` is `LayoutStrategy<void, string>`. Its function-property `layout` cannot receive arbitrary unknown state under strict function checking, so registration needs an unsafe cast. The registry should accept the built-in strategy while keeping each strategy's state paired with its hooks.
- evidence: read
- severity: medium
- fix: src/react/strategies.tsx
- size: design
- cause: heterogeneous strategy state represented as unknown input
- confidence: sure

## The preview contract tells custom strategies to insert a pane the host has already inserted
- where: src/layout-types.ts:677 (LayoutStrategyHooks.layout)
- scenario: A custom equal-width row copies `items` and splices the preview ID at `insertIndex` for a cross-container arrival, following the layout hook's instructions and the `LayoutPreview` comment that only describes pre-splicing for reorders. Drag C between A and B. The host's trial already passes [A, C, B] with `reorder: false`, so the custom strategy lays out four slots and one C entry overwrites the other in its placement map. The actual drop has three slots. The public contract should explain that host previews already contain the arrival and distinguish them from unprojected direct-call previews.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: trial-projected input shares the legacy insertion contract
- confidence: sure

## The placement cell type accepts a drop-only flow instruction that reserves a cell when stored
- where: src/layout-types.ts:88 (LayoutPlacement.cell)
- scenario: A grid integration reuses the cell returned by `cellAt` when building a pane's placement, as the shared `LayoutCell` type permits. For a compact grid's flowed occupant B, the result can be `{ col: 0, row: 1, flowBefore: 'b' }`. The drop planner inserts before B and clears the explicit cell, but passing that same value through `LayoutItem.placement.cell` reserves column 0, row 1 instead and ignores `flowBefore`. The stored-cell type should exclude the instruction used for an ordinary insertion.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts, src/dnd/DragEngine/commit/plan.ts
- size: design
- cause: stored coordinates and transient drop intents share a type
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 3 findings, files read: 5 -->
