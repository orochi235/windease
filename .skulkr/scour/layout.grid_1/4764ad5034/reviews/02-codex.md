## A flowing pin loses the only capacity slot in a compact grid
- where: src/layout/grid/cells.ts:93 (reserveCells)
- scenario: With `cols: 2, maxItems: 1, compact: 'up'`, an unpinned child at { col: 0, row: 0 } takes the only slot before a pinned child without a cell reaches flow. The pin should win the capacity slot.
- evidence: read
- severity: medium
- size: function
- cause: compact reservation skips the budget for flowed pins
- confidence: sure

## A flow-drop preview restores the old cell from legacy metadata
- where: src/layout/grid/drop.ts:24 (projectGridDrop)
- scenario: Preview an ordinary reorder of a child with cell { col: 2, row: 0 } and the same placement bag exposed through deprecated `meta`. The projection removes `cell` from `placement`, then `placementOf` reads it back from `meta`. The preview still reserves column 2 while the committed reorder clears the cell and flows the child at the new index.
- evidence: read
- severity: medium
- size: line
- cause: stale metadata alias survives placement projection
- confidence: sure

## A single fixed-height row stays placed when it exceeds the viewport
- where: src/layout/grid/geometry.ts:108 (gridGeometry)
- scenario: Render one child with `cell: { h: 80 }, overflowMode: 'unplaced'` in a 60px-high container. The result places the 80px row and reports 20px of overflow. The fixed-cell contract sends rows past the container height to `unplaced`.
- evidence: read
- severity: medium
- size: function
- cause: overflow pruning always retains at least one row
- confidence: sure

## Dividing the height evenly can make a fitting grid discard a row
- where: src/layout/grid/geometry.ts:105 (gridGeometry)
- scenario: Place eleven children in one column in a 100px-high container with `overflowMode: 'unplaced'`, no gaps, and no floors. The reconstructed height is 100.00000000000001px, so the fit test discards at least one child even though all eleven fit by construction.
- evidence: read
- severity: medium
- size: line
- cause: exact comparison of reconstructed fractional extent
- confidence: sure

## Pixel overflow changes the order of the unplaced list
- where: src/layout/grid/geometry.ts:73 (gridGeometry)
- scenario: With `cols: 1, maxRows: 2, cell: { h: 60 }, overflowMode: 'unplaced'`, a 60px-high viewport and children A, B, C, the tiling first rejects C and the pixel pass then rejects B. The result is [C, B] instead of the established child order [B, C].
- evidence: read
- severity: low
- size: function
- cause: rejections concatenated in pass order
- confidence: sure

## A column cap can defeat fit's narrower-grid tie break
- where: src/layout/grid/dims.ts:155 (resolveDims)
- scenario: Fit 12 unit children in a 1000×300 container with `orientation: 'fit', maxCols: 5`. The unrestricted search chooses six columns and clamps to five. Four and five columns both give three rows and a 100px shorter side. The tie break should choose four columns, which gives each child 250px of width instead of 200px.
- evidence: read
- severity: low
- size: function
- cause: column cap applied after candidate scoring
- confidence: sure

## Cell hit testing misses the exposed edge of an overlapping track
- where: src/layout/grid/axis.ts:213 (trackAt)
- scenario: With column tracks [100, 30] and `gap: -60`, the first track covers x=0–100 and the second covers x=40–70. Drag the first child over its own exposed track at x=80, where its own occupancy is excluded. The hit test returns no track instead of column 0.
- evidence: read
- severity: low
- size: function
- cause: next track start truncates the hit interval under overlap
- confidence: sure

## Overlap can hide horizontal overflow from the reported extent
- where: src/layout/grid/geometry.ts:197 (gridGeometry)
- scenario: Place one child in each column with `tracks: { cols: [100, 30] }, gap: -60` and viewport width 80. The first child reaches x=100 and the second ends at x=70. The reported width overflow is zero even though 20px of the first child lies beyond the viewport.
- evidence: read
- severity: low
- fix: src/layout/grid/axis.ts
- size: function
- cause: axis extent assumes the last track ends furthest right
- confidence: sure

## Grid tracing reports a collision when a row only failed the height limit
- where: src/layout/grid/layout.ts:36 (traceCells)
- scenario: Put an explicit child at { col: 0, row: 1 } beneath a flowing child in a one-column grid with 60px rows, a 60px viewport and `overflowMode: 'unplaced'`. The explicit reservation succeeds and pixel pruning removes it. The trace claims a collision or full grid instead of identifying the viewport height limit.
- evidence: read
- severity: low
- fix: src/layout/grid/geometry.ts
- size: function
- cause: tracing lacks the pixel-pruning reason
- confidence: sure

## A child that cannot collapse loses both of its size floors
- where: src/layout/grid/geometry.ts:63 (gridGeometry)
- scenario: In a 200×200 two-column grid under `overflowMode: 'scroll'`, put an empty container at (0,0) whose policy requests a zero-size collapse and whose open-state minSize is 150×150. Put open siblings at (1,0) and (0,1). Both of the empty container's tracks are needed by an open sibling, so the result still renders it open, but at 100×100 with no overflow. An open placement should retain its floors.
- evidence: read
- severity: medium
- size: function
- cause: floors suppressed by the requested collapse before checking whether a track collapses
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

<!-- done: 10 findings, files read: 8 -->
