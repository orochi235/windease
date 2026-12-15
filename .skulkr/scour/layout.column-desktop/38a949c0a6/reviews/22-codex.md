## Sparse explicit grid cells allocate storage for all intervening rows
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: A scrollable 2,048-column spreadsheet grid with a single explicit cell at row 999,999 allocates a 256 MB bitmask for one occupied cell. Adding another sparse cell just past that row doubles the allocation. Layout can stall or fail under memory pressure even though only two cells need to be stored.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dense bitmask indexed by absolute row and full grid stride
- confidence: sure

## A bottom corner can hide a title control that has room on the opposite side
- where: src/layout/desktop-controls.ts:177 (controlAffordances)
- scenario: In a 24×24 window with the default 6px resize edges and 22px title band, set `resizable: ['nw', 'ne', 'sw']` and one close control on the end. The two north corners occupy the top 12px. The bottom-left corner occupies only the left half below that, leaving room for a 10px close control at the bottom-right of the title band. The code reserves the bottom corner's height across the entire width and emits no close control.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: whole-width exclusion for partial-width south corners
- confidence: sure

## Grid config checking misses a combination that makes layout throw
- where: src/layout/config-check.ts:389 (checkKeys)
- scenario: Pass grid config `{ cols: 3, maxCols: 5, maxItems: 8 }`. The checker reports only that `maxCols` is ignored when `cols` is set, because it removes inactive members before checking exclusivity. Grid's `readDims` throws for `maxItems` plus `maxCols` before applying `cols` precedence. The diagnostic should agree with the combination the grid actually rejects.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/strategy.ts
- size: function
- cause: validation and runtime apply exclusivity and precedence in different orders
- confidence: sure

## An incomplete column pocket passes config checking and silently does nothing
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: Set `pocket: { w: 40 }` and lay out a 20×20 item alongside larger items. Config checking reports no problem because nested keys are optional. The pocket pass requires both dimensions, so the small item remains in ordinary flow. The checker should identify the missing height.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: optional nested fields describe a pair the runtime requires together
- confidence: sure

## Zoom moves other cascaded windows even when their positions are locked
- where: src/layout/desktop-controls.ts:285 (dispatchControl)
- scenario: Two windows have no stored coordinates, the cascade step is 24px, and the second window has `lock.move`. Clicking Zoom on the first writes explicit coordinates, removes it from the cascade, and moves the locked second window from (24, 24) to (0, 0). Depth controls already preserve the displayed position of locked cascade siblings when they would shift.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: zoom writes coordinates without preserving affected locked cascade slots
- confidence: sure

<!-- src/layout/desktop.ts is absent from frozen commit 2663e9e5eb90fa9ea73e3a60fd50ea82c9ac7bf7. The implementation under src/layout/desktop/ was read for call-site context. -->

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 5 findings, files read: 5 -->
