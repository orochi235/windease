## Compact grids can give the only item slot to an unpinned pane
- where: src/layout/grid/cells.ts:93 (reserveCells)
- scenario: With two columns, compact up and maxItems 1, give the first pane a pin but no cell and the second pane an explicit cell at column 1. The explicit pane consumes the entire item budget before flow starts, even though the pin fits in column 0 and pin priority should give it the slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compact reservations bypass the budget held for flowing pins
- confidence: sure

## Unplaced mode drops a row that fits exactly
- where: src/layout/grid/geometry.ts:105 (gridGeometry)
- scenario: Give a one-column grid eleven ordinary panes, 200 px of height, no gap and overflowMode unplaced. Uniform division assigns each row 200/11 px. Multiplying back yields 200.00000000000003, so the strict fit check discards the eleventh pane even though the rows are dividing up the available height exactly.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: exact pixel comparison after dividing and multiplying
- confidence: sure

## An index drop keeps a legacy explicit cell in the preview
- where: src/layout/grid/drop.ts:25 (projectGridDrop)
- scenario: A headless host supplies a child with meta.cell at column 0 and previews reordering it after a sibling in a two-column grid. After the splice, the preview strips cell from placement but retains meta. placementOf reads meta.cell again, so the dragged child reserves its old column and the sibling cannot flow into it. The index preview should clear the cell for both supported LayoutItem representations.
- evidence: read
- severity: low
- fix:
- size: line
- cause: legacy metadata survives deletion from the merged placement
- confidence: sure

## Empty fixed-width columns make a fitting grid report horizontal overflow
- where: src/layout/grid/geometry.ts:197 (gridGeometry)
- scenario: Set cols to 4, cell.w to 100 and justify to end in a 300 px container with just two panes. The panes occupy x=100 through x=300, but the result reports 100 px of overflow by measuring four unaligned columns. A scroll host gets a blank horizontal scroll range even though all placed content fits.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overflow measures configured tracks instead of occupied columns
- confidence: sure

## An overlapping short track hides the trailing part of the previous track from cell drops
- where: src/layout/grid/axis.ts:213 (trackAt)
- scenario: Use column tracks of 100 and 20 px with a -30 px gap and a single placed pane in the second track, leaving the first track empty. The second track spans x=70 through x=90, so x=95 is inside only the empty first track. The cell hit-test returns undefined there and the drop falls back to index insertion instead of placing into column 0.
- evidence: read
- severity: low
- fix:
- size: function
- cause: track lookup assumes a later start always cuts off the earlier track
- confidence: sure

## A cell drop can accept a tracked row span that the grid immediately hides
- where: src/layout/grid/geometry.ts:146 (gridGeometry)
- scenario: Set two columns, tracks.rows to [60, 60], overflowMode to unplaced and drop.cell to true in a 100 px tall grid. Place one pane in column 0 of the first row, then drop an incoming two-row pane into column 1. The current single tracked row produces no pixel row cap, so cellAt accepts the empty column. The committed two-row span extends to 120 px, and the overflow pass immediately sends the arriving pane to unplaced.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: hit-testing only accounts for future row extents on uniform axes
- confidence: sure

## A zero-width collapsed last column leaves a trailing gap
- where: src/layout/grid/axis.ts:178 (activeGaps)
- scenario: In a 300 px two-column grid with a 10 px gap, put an open pane in column 0 and a sole child collapsed to extent 0 in column 1 of the same row. The open pane is 290 px wide and the zero-width pane starts at x=300. The collapse contract frees the gap too, so the open pane should use all 300 px.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: function
- cause: gap removal only checks the track on its leading side
- confidence: sure

## Grid validation calls an active row cap ignored
- where: src/layout/grid/dims.ts:137 (resolveDims)
- scenario: Configure cols: 2, rows: 1 and maxRows: 2 with four one-cell panes. The config conflict rules say rows is ignored because cols is set, and maxRows is ignored because rows is set. Both layout and capacity checking actually use maxRows and reject a fifth pane. Validation should identify the cap the grid is using so a caller can predict which panes fit.
- evidence: read
- severity: low
- fix: src/layout/grid/config.ts, src/layout/grid/strategy.ts
- size: line
- cause: independent ignored-key rules miss precedence between three options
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

<!-- done: 8 findings, files read: 8 -->
