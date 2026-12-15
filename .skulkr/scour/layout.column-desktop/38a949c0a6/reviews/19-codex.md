## Reserving a far-away grid cell allocates storage for every intervening row
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: In a sparse spreadsheet-style grid with 16,384 columns, put a single explicitly positioned item at column 0, row 999,999. Reserving that cell alone allocates a 512-million-word typed array, about 2 GB, and can exhaust memory or fail layout on a memory-constrained host. The cost should follow the occupied region, which here is one cell, rather than the empty rows above it.
- evidence: read
- severity: low
- fix: src/layout/cell-packer.ts
- size: design
- cause: dense row indexing for sparse explicit reservations
- confidence: sure

## The column config checker accepts pocket settings that cannot enable pocketing
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: A host supplies `pocket: { w: 40 }` while configuring the documented small-item pocket. The checker returns no issues because nested fields are all optional, but `packPocketSize` requires two positive dimensions and the column lays every item out in ordinary flow. The checker should flag the missing height. It also accepts `{ w: 40, h: 0 }`, which has the same silent fallback.
- evidence: read
- severity: low
- fix: src/layout/column.ts, src/layout/config-check.ts
- size: design
- cause: the schema cannot require both positive pocket dimensions
- confidence: sure

## Config conflict checking can approve a grid whose layout throws
- where: src/layout/config-check.ts:387 (checkKeys)
- scenario: Configure a grid with `{ cols: 3, maxCols: 4, maxItems: 6 }`. The checker marks `maxCols` inactive because `cols` is present, then filters it out of the `maxItems`/ `maxCols` exclusivity check. It reports only that `maxCols` is ignored. Both layout and drag acceptance call `readDims`, which rejects the combination before checking which column limit applies. The checker needs to surface the rejected combination, or grid must actually ignore `maxCols` in this case.
- evidence: read
- severity: medium
- fix: src/layout/config-check.ts, src/layout/grid/strategy.ts, src/layout/grid/dims.ts
- size: design
- cause: exclusivity is checked only for active options, while grid rejects based on presence
- confidence: sure

## A bottom resize corner can suppress every title control even with room beside it
- where: src/layout/desktop-controls.ts:177 (controlAffordances)
- scenario: Render a 200×20 desktop window with `handleSize: 22`, `edgeSize: 10`, `resizable: ['n', 'sw']`, and close and minimize controls. The top resize strip takes the top 10 pixels and the bottom-left resize corner takes only the leftmost 10 pixels of the bottom half. The remaining 190×10 band could hold both controls. The code subtracts the bottom corner's height across the entire window, leaving both candidates zero height and returning no controls.
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts, src/layout/desktop/layout.ts
- size: function
- cause: bottom corners are treated as full-width resize strips
- confidence: sure

## Conflicts inside a config object whose literal key contains a dot are missed
- where: src/layout/config-check.ts:190 (hasValidValue)
- scenario: A custom strategy declares a literal `'toolbar.size'` object with numeric `width` and `columns` fields. It declares those fields exclusive as `['toolbar.size.width', 'toolbar.size.columns']`. For `{ 'toolbar.size': { width: 120, columns: 3 } }`, recursive field validation recognises both fields, but conflict resolution looks for a top-level `toolbar` object and returns no conflict. A literal key containing a dot needs to remain addressable when it holds a nested spec.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: path parsing matches a literal dotted key only at the end of a path
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

`src/layout/desktop.ts` is absent from the checkout and from frozen commit `2663e9e5eb90fa9ea73e3a60fd50ea82c9ac7bf7`.

<!-- done: 5 findings, files read: 5 -->
