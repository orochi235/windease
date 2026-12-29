## The grid cell type mixes stored coordinates with a flow-only drop instruction
- where: src/layout-types.ts:71 (LayoutCell)
- scenario: The built-in compact grid emits `{ col: 0, row: 1, flowBefore: 'b' }` in its cell-drop test. The same object typechecks as `LayoutItem.placement.cell` when a headless caller saves the result and feeds it back into layout. The preview and commit treat it as ordinary insertion before `b` without reserving a cell, but direct layout treats it as an explicit cell at column 0, row 1 and ignores `flowBefore`. The type should distinguish a storable cell from the insertion instruction so it rejects that assignment.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts, src/layout/preview-items.ts, src/dnd/DragEngine/commit/plan.ts
- size: design
- cause: shared type for persisted cells and drop intents
- confidence: sure

## Files read

src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 1 findings, files read: 5 -->
