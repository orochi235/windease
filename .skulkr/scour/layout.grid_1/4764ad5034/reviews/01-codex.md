## Compact grids spend the last capacity slot before considering a flowing pin
- where: src/layout/grid/cells.ts:92 (reserveCells)
- scenario: With `cols: 2, maxItems: 1, compact: 'up'`, give child A an ordinary pin and no cell, and child B an explicit cell. The compact pass fills the cap with B before the flow loop sees A. The same configuration without gravity holds the slot for A, as the grid's pinned capacity rule requires.
- evidence: read
- severity: medium
- size: function
- cause: compact reservation bypasses the flow pin budget
- confidence: sure

## Wide and tall auto-balance size the grid for children excluded by maxItems
- where: src/layout/grid/dims.ts:160 (resolveDims)
- scenario: In a default wide grid with nine ordinary children and `maxItems: 2`, the two survivors each get one third of the width because the column count is three. Removing the seven already-unplaced children gives each survivor half the width. The fit branch already bases its count on the admission cap.
- evidence: read
- severity: medium
- size: line
- cause: uncapped item count in the square-root branch
- confidence: sure

## Tracks.cols can silently turn off an explicit row cap
- where: src/layout/grid/dims.ts:136 (resolveDims)
- scenario: Configure `rows: 2, tracks: { cols: [100, 100] }, flow: 'column'` for four tiles. The inferred column count is treated as an explicit `cols` option, so all four tiles land in the first column over four rows. The documented two-row column flow should wrap after the second tile. With a row cap, the same mistake also makes acceptance effectively unlimited here.
- evidence: read
- severity: medium
- size: function
- cause: inferred and explicitly configured column counts are conflated
- confidence: sure

## An ordinary drop preview can resurrect the explicit cell it clears
- where: src/layout/grid/drop.ts:24 (projectGridDrop)
- scenario: Drag a celled child into ordinary flow. The layout adapter supplies the membership bag as both `placement` and its deprecated `meta` alias. The projection removes `cell` from a new placement bag but retains the old alias. When grid packing calls `placementOf`, the old cell is merged back, so the ghost stays celled while the committed drop flows.
- evidence: read
- severity: medium
- size: line
- cause: a removed key survives in the deprecated placement alias
- confidence: sure

## Unplaced mode retains a first row that cannot fit
- where: src/layout/grid/geometry.ts:108 (gridGeometry)
- scenario: Render a fixed-height 56 px grid in a 40 px high viewport under `overflowMode: 'unplaced'`. One tile still gets a 56 px rectangle and the grid reports height overflow. With more tiles the prefix search also keeps at least one row. The documented mode sends rows past the viewport to `unplaced`.
- evidence: read
- severity: medium
- size: function
- cause: the row-prefix search has a minimum of one retained row
- confidence: sure

## A zero-height last row still takes a gap away from the open row
- where: src/layout/grid/axis.ts:171 (activeGaps)
- scenario: In a 100 px high single-column grid with `gap: 10`, put an ordinary pane first and a pane collapsed to zero second. The ordinary pane gets 90 px, and a 10 px gap remains before the zero-height pane. The documented zero-extent behavior gives the open pane all 100 px, as it already does when the zero-height pane is first.
- evidence: read
- severity: low
- fix: src/layout/grid/axis.ts, src/layout/grid/geometry.ts
- size: function
- cause: the gap rule looks only at the preceding track
- confidence: sure

## An unused fixed-width column creates horizontal overflow
- where: src/layout/grid/geometry.ts:197 (gridGeometry)
- scenario: Lay out one tile in a 200 px viewport with `cols: 4, cell: { w: 80 }, justify: 'end'`. The tile fits at x=120 through x=200, and justification treats the unused columns as leftover space, but overflow reports 120 px from counting all four fixed-width columns. A scrolling host receives horizontal excess even though the only placed content ends at its viewport edge.
- evidence: read
- severity: medium
- size: line
- cause: width overflow measures all configured columns instead of the occupied extent
- confidence: sure

## Pixel-rejected explicit cells are traced as collisions or count exhaustion
- where: src/layout/grid/layout.ts:38 (traceCells)
- scenario: Enable the documented layout diagnostics for two explicit tiles in successive rows with `cols: 1, cell: { h: 60 }, overflowMode: 'unplaced'` and a 100 px high viewport. Geometry successfully packs both but removes the second row for height. The trace says the second tile collided or the grid was full, with no pixel-overflow diagnosis.
- evidence: read
- severity: low
- fix: src/layout/grid/layout.ts, src/layout/grid/geometry.ts
- size: function
- cause: placement diagnostics only see reservations after pixel culling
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
