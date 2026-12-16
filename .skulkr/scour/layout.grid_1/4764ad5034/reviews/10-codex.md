## Compact reservations can consume the slot a flowed pin should win
- where: src/layout/grid/cells.ts:102 (reserveCells)
- scenario: With `{ cols: 2, maxItems: 1, compact: 'up' }`, one unpinned item with cell (0, 0) and one pinned item with no explicit cell compete for the single item slot. The compact pass places the unpinned item before any flow runs, leaving the pin unplaced even though it has room to fit and should win the capacity race.
- evidence: read
- severity: medium
- size: function
- cause: pin priority applies only within the explicit compact pass
- confidence: sure

## A fixed cell width and an equal negative gap make grid layout throw
- where: src/layout/grid/dims.ts:35 (fitCols)
- scenario: Lay out one item in a 300px-wide grid with `{ cell: { w: 60 }, gap: -60 }` to overlap cells by their full width. With no explicit column cap, the zero stride makes the computed column count infinite. The packer tries to allocate an infinite typed array on its first reservation and throws instead of producing a finite layout.
- evidence: read
- severity: low
- size: function
- cause: fixed-width fit divides by an unchecked stride
- confidence: sure

## An overlapping tall row can extend past the viewport without triggering vertical overflow
- where: src/layout/grid/geometry.ts:123 (gridGeometry)
- scenario: Put one item in each row of `{ cols: 1, tracks: { rows: [100, 20] }, gap: -30 }` in a viewport 95px tall. Row zero ends at 100px and row one ends at 90px. The grid reports no vertical overflow in scroll mode, and in unplaced mode it keeps the crossing row, because both decisions use only the final row's end.
- evidence: read
- severity: medium
- size: function
- cause: row fit uses final track edge instead of maximum extent
- confidence: sure

## A partially overlapping explicit span blocks an otherwise valid drop
- where: src/layout/grid/dims.ts:97 (requestedArea)
- scenario: In a non-compact grid with `{ cols: 3, maxRows: 1 }`, A occupies columns 0–1 and B asks for columns 1–2 on the same row. B remains unplaced and column 2 is empty. Drag in a one-cell child. Capacity charges for both spans because they have different origins and rejects the drop, though layout would keep A and place the newcomer in column 2. A collision at the same origin already leaves room for this kind of drop.
- evidence: read
- severity: medium
- size: design
- cause: capacity deduplicates origins but counts whole intersecting reservations
- confidence: sure

## Direct grid previews keep an existing child in its old order
- where: src/layout/grid/drop.ts:26 (projectGridDrop)
- scenario: Call the public grid layout with items [A, B], two columns, and preview `{ insertId: 'B', insertIndex: 0, cursor: { x: 0, y: 0 } }`. It reports a preview but draws A before B. The grid's `getDropPreview` for the same inputs draws B before A. The projection assumes that finding B in the list means an adapter already applied the proposed order, even when a caller supplied the original list directly.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts, src/layout-node-adapter.ts, src/layout-types.ts
- size: design
- cause: existing child doubles as marker for an already spliced preview
- confidence: sure

## One collapse candidate can make a sparse grid trim rows quadratically
- where: src/layout/grid/geometry.ts:130 (gridGeometry)
- scenario: Use a 240px-high grid with `{ cols: 1, cell: { h: 24 }, overflowMode: 'unplaced' }`, an empty container collapsed to a 24px rail in row 0, and a widget explicitly assigned to row 10000 of a sparse sheet. Even though most rows are empty, fitting the grid walks down from row 10001 one row at a time and allocates and traverses arrays proportional to each candidate row count. A layout can stall while deciding that the widget is off the sheet's visible portion.
- evidence: read
- severity: medium
- size: design
- cause: linear prefix search rebuilds full track arrays for every candidate
- confidence: sure

## A spanning pane gets a negative width when overlapped tracks cross
- where: src/layout/grid/axis.ts:100 (listedAxis)
- scenario: Give one pane a two-column span with `{ tracks: { cols: [30, 20] }, gap: -60 }`. The first track covers x=0–30 and the second covers x=-30–-10. Their span produces a width of -10 because the axis subtracts the first start from the final track's end. The placement needs a non-negative extent covering the tracks. A uniform fixed-size axis has the same failure when the configured overlap exceeds its cell width.
- evidence: read
- severity: low
- fix: src/layout/grid/layout.ts
- size: design
- cause: span length assumes tracks advance in pixel order
- confidence: sure

## Files read

src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts
src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts

<!-- done: 7 findings, files read: 8 -->
