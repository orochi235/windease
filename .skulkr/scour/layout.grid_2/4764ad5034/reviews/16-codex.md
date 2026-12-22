## Warped horizontal seams borrow sticky offsets from unrelated rows
- where: src/layout/grid/sticky.ts:90 (stickCells)
- scenario: Give a scrollable grid with horizontal seam bands from Warp a sticky first row and a resizable horizontal seam on a later row that scrolls. Horizontal seam bands are indexed by column. Band zero nevertheless receives the first row's sticky y inset, so that segment can stick at the top while the rest of the seam scrolls with its actual row. A band crossing a sticky column also misses that column's x inset.
- evidence: read
- severity: medium
- fix: src/layout/grid/sticky.ts
- size: function
- cause: cross-axis band index always interpreted as a row
- confidence: sure

## Grid hover admission scans prior spans for each explicitly placed item
- where: src/layout/grid/strategy.ts:85 (canAccept)
- scenario: Drag into a bounded noncompact dashboard containing many explicitly positioned 2-by-1 widgets in distinct cells. On every admission check, fitsCapacity calls requestedArea with cell clipping, and each widget scans the previously claimed spans even when none overlaps. The checks take quadratic time in the number of widgets instead of the required linear time per pointermove. Compact admission also sorts the placed-cell candidates on this path.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/cells.ts
- size: design
- cause: overlap checks and compact ordering run during hover admission
- confidence: sure

## Files read

src/layout/grid/reach.ts
src/layout/grid/resize.ts
src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 2 findings, files read: 8 -->
