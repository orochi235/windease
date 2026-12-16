## Drop acceptance visits every cell in an explicit span on pointermove
- where: src/layout/grid/dims.ts:103 (requestedArea)
- scenario: Hover a panel over a capped 100-column by 50-row board containing a single explicit 100-by-50 span. Even with only two items in the prospective list, every acceptance check builds and stores 5,000 coordinate strings before it can reject the drop. The hot path must scale with item count.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: design
- cause: per-cell collision bookkeeping in the count check
- confidence: sure

## Fit orientation can choose smaller cells because it scores rows the layout cannot pack
- where: src/layout/grid/dims.ts:147 (fittedCols)
- scenario: In a 200-by-200 grid with fit orientation, flow three panels with spans 2-by-1, 1-by-2 and 2-by-1 in that order. Two columns score as three rows from total area, tying the three-column candidate. With two columns the middle panel blocks both rows 1 and 2 from taking the last wide panel, so the actual grid has four rows and 50px as its shorter cell side. Three columns pack in two rows with a shorter side of about 67px.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/tiling.ts
- size: function
- cause: area estimate ignores span fragmentation
- confidence: sure

## A compact grid can reject a drop into a free column because it charges an already unplaced panel
- where: src/layout/grid/dims.ts:226 (fitsCapacity)
- scenario: Use two columns, maxRows 2 and compact up. Two existing explicit two-row panels request column 0 at rows 0 and 1. The second is already unplaced because gravity cannot fit it beneath the first. An incoming one-cell panel fits in column 1, but acceptance counts all five requested cells and rejects the drop against a capacity of four.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/strategy.ts
- size: design
- cause: charged area includes compacted panels outside capacity
- confidence: sure

## Even spacing leaves unequal outer margins when pixel tracks overlap
- where: src/layout/grid/geometry.ts:60 (alignment)
- scenario: Place two children on pixel columns [100, 30] in a 130px container with gap -60 and justify evenly. The first column determines the group's rightmost edge, but the 30px of slack is divided into three 10px parts as if spreading the inner gap also moved that edge. The result has a 10px left margin and a 20px right margin. Equal distribution needs to account for which track actually sets the edge after spacing. The same error affects row alignment.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: function
- cause: evenly assumes the rightmost edge advances with every gap
- confidence: sure

## Unplaced mode keeps rows that overlap past the top edge
- where: src/layout/grid/geometry.ts:149 (gridGeometry)
- scenario: Put two panels in one column with pixel rows [30, 100], gap -60, a 100px-high viewport and overflowMode unplaced. The second row spans y=-30 through 70. The fit check sees only the bottom at 70, leaves both rows placed, and reports 30px of top overflow. The first row fits on its own and the second should be withheld in this mode.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: function
- cause: row fit checks only the trailing edge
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

<!-- done: 5 findings, files read: 8 -->
