## Noncompact admission charges space to a resident the grid already leaves unplaced
- where: src/layout/grid/admission.ts:65 (fitsCapacity)
- scenario: Configure `{ cols: 3, maxRows: 1 }` with a celled resident in the middle and a flowing resident two columns wide. Layout already leaves the wide resident unplaced because the outer slots are isolated. Drop a one-cell pane into the flow. The packer can place it in either outer slot, but admission rejects the arrival because it adds the unplaced resident's two cells to the requested area. Compact admission trials the same ambiguous rejection and lets the one-cell pane in.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts, src/layout/grid/dims.ts
- size: function
- cause: Unplaced flowing spans consume admission area
- confidence: sure

## Fit orientation scores rows that fill false will never draw
- where: src/layout/grid/dims.ts:212 (fittedCols)
- scenario: Lay out four unit panes in a 350 by 400 viewport with `{ orientation: 'fit', maxRows: 4, fill: false }`. The two-column candidate scores 175 using two packed rows, then layout draws four rows, giving it a real score of 100. One column also scores 100 with the four drawn rows and should win under fit's documented narrower-grid tie break.
- evidence: read
- severity: low
- fix: src/layout/grid/dims.ts
- size: function
- cause: Candidate scoring ignores reserved empty rows
- confidence: sure

## Direct grid reorder preview ignores the requested insertion index
- where: src/layout/grid/drop.ts:28 (projectGridDrop)
- scenario: Call the public grid strategy's layout with flowing items A, B, C in a three-column grid and a preview with `insertId: 'C', insertIndex: 0, reorder: true` and no cell. The result marks the preview accepted but leaves C in the last column because finding an existing item is taken as proof the caller already moved it. The declared preview seam puts C in the first column.
- evidence: read
- severity: low
- fix: src/layout/grid/drop.ts, src/layout/grid/strategy.ts
- size: function
- cause: An existing child is assumed to have been spliced
- confidence: sure

## Compact layout traces a capacity collision as an out-of-bounds stored row
- where: src/layout/grid/layout.ts:31 (traceCells)
- scenario: In a grid with one column, `maxRows: 1`, and `compact: 'up'`, put two explicit children in that column with stated rows 0 and 5. The second child is unplaced because the first took the only row. The layout trace says its original row is outside the grid, although that stored row is legal under gravity and the child lands in row 0 as soon as the first child is removed.
- evidence: read
- severity: low
- fix: src/layout/grid/layout.ts
- size: line
- cause: Noncompact row bounds used for compact diagnostics
- confidence: sure

## Files read

src/layout/grid/admission.ts
src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts
src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts

<!-- done: 4 findings, files read: 9 -->
