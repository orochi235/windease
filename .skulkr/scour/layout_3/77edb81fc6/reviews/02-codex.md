## Span reach rescans empty cells for every pane in a sparse grid
- where: src/layout/grid-room.ts:39 (gridRoom)
- scenario: Lay out a resizable schedule with `cols: 365`, `maxRows: 1440`, one 1×1 pane anchored at cell `{ col: 364, row: 1439 }`, and 100 flowing 1×1 panes. The anchor makes `occupiedRows` 1,440 for every flowing pane's reach calculation. Building their bounds performs 52,560,000 synchronous occupancy checks per layout, even though nearly all cells are empty. A sparse occupancy scan could account for the empty rows and columns without checking each cell for each pane.
- evidence: read
- severity: low
- fix: src/layout/cell-packer.ts, src/layout/grid-reach.ts
- size: design
- cause: dense scan through the last occupied row
- confidence: sure

## Files read

src/layout/grid-room.ts

<!-- done: 1 findings, files read: 1 -->
