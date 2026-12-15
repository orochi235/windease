## An ordinary explicit cell takes the last slot from a flowed pin under gravity

- where: src/layout/grid/cells.ts:92 (reserveCells)
- scenario: A two-column dashboard with compact: 'up' and maxItems: 1 has an ordinary child at cell (0, 0) and a pinned child with no explicit cell. The explicit pass uses the only slot, leaving the pin unplaced even though it could flow into the grid and pinned children are supposed to win count capacity.
- evidence: read
- severity: medium
- fix: src/layout/grid/compact.test.ts
- size: function
- cause: compact reservation spends the count budget before flowed pins run
- confidence: sure

## A column track list silently disables an explicit row cap

- where: src/layout/grid/dims.ts:137 (resolveDims)
- scenario: Configure tracks.cols: [100, 100], rows: 1, and flow: 'column' for two ordinary children. The track list supplies the width, but also makes resolveDims drop rows, so both children stack in column zero. The documented one-row cap should make the second child wrap into column one. An explicit maxRows: 1 instead does wrap them.
- evidence: read
- severity: medium
- fix: src/layout/grid/tiling.ts, src/layout/grid/grid.test.ts
- size: function
- cause: track-derived column count treated as an explicit cols option
- confidence: sure

## Auto-balance sizes capped grids for children that can never be shown

- where: src/layout/grid/dims.ts:160 (resolveDims)
- scenario: A launcher with maxItems: 4 receives 25 ordinary children. Default wide balance gives the four survivors four narrow cells in one row of a five-column grid. Those same four children alone form a full 2×2 layout. Tall has the same count bug, while fit already balances on at most four.
- evidence: read
- severity: medium
- fix: src/layout/grid/tiling.test.ts
- size: line
- cause: square-root balance ignores the count cap
- confidence: sure

## A flow drop preview restores the old cell from legacy metadata

- where: src/layout/grid/drop.ts:24 (projectGridDrop)
- scenario: Drag a celled child into the ordinary flow. The layout adapter aliases the placement bag as deprecated meta, and the preview copies that alias even as it removes cell from placement. When the grid reads the preview item through placementOf, meta supplies the removed key. The preview holds the child in its old cell, but the committed move clears the cell and the child flows at its new index.
- evidence: read
- severity: medium
- fix: src/layout/grid/cell-drop.test.ts
- size: line
- cause: stale meta alias survives removal from placement
- confidence: sure

## Collapsing the final grid track to zero leaves its gap behind

- where: src/layout/grid/axis.ts:90 (listedAxis)
- scenario: In a 600px-wide two-column grid with a 10px gap, the only child in column two collapses to zero. The open column is allocated 590px and the zero-width column starts at x=600. With only one open column and no gap held for a zero-extent pane, the open column should get all 600px.
- evidence: read
- severity: medium
- fix: src/layout/grid/collapse.test.ts
- size: function
- cause: gap counting checks the leading track of each boundary only
- confidence: sure

## Grid reports horizontal overflow for unused fixed-width columns

- where: src/layout/grid/geometry.ts:197 (gridGeometry)
- scenario: In a 150px-wide grid with cols: 5, cell.w: 60 and justify: 'center', two ordinary children are placed across x=15 through x=135. The layout reports 150px of width overflow based on all five columns, so a scrolling host exposes excess width even though the centered content fits.
- evidence: read
- severity: medium
- fix: src/layout/grid/justify.test.ts
- size: line
- cause: overflow measures configured width while justification measures occupied width
- confidence: sure

## Two children claiming the same cell block a drop into a free cell

- where: src/layout/grid/dims.ts:180 (fitsCapacity)
- scenario: A two-column grid capped at one row contains A and B explicitly claiming (0, 0). The layout places A and already withholds B. Drag C from another grid onto (1, 0). Cell hit-testing correctly identifies that slot as free, but acceptance counts three requested cells against a capacity of two. Placing C at (1, 0) would preserve A and leave only B withheld, as before.
- evidence: read
- severity: medium
- fix: src/layout/grid/cell-drop.test.ts
- size: function
- cause: area estimate charges multiple explicit claimants for the same cell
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
