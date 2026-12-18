## Fit-oriented grids cap a span at the old column count
- where: src/layout/grid/resize.ts:31 (spanLimits)
- scenario: Lay out four unit items in a 600×400 viewport with orientation 'fit' and resizing enabled. Two and three columns initially tie at 200 px per cell, so the grid uses two. Giving the first item span.cols 3 makes three columns win and still places all four items. The initial handle advertises a maximum of two and cannot reach three in one drag or End press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: span search assumes the fitted column count survives span changes
- confidence: sure

## Resizing a tracked row can make the seam jump when a hidden row fits
- where: src/layout/grid/seams.ts:97 (seamAt)
- scenario: In a 250px-high grid with three occupied 100px pixel rows, align 'center', and overflowMode 'unplaced', the first two rows appear and the first seam is at y=125. Drag it to y=100. The projection shrinks row one to 50px using the two currently visible rows. All three rows now fit, so the actual seam redraws at y=50. The drag should resolve against the geometry its write will produce.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts, src/layout/grid/resize.ts
- size: design
- cause: track projection fixes the visible row prefix across the resize
- confidence: sure

## Grid admission scans earlier spans on each pointer move
- where: src/layout/grid/strategy.ts:83 (gridStrategy.canAccept)
- scenario: In a grid capped at 20 columns and 20 rows, give each row its own nonoverlapping two-column celled panel and hover an incoming unit panel. The area check compares each existing panel against every previously seen span. Larger ordinary dashboards multiply the work quadratically on each hover even though the contract requires O(items).
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: design
- cause: pairwise overlap checks in capacity estimation
- confidence: sure

## Compact admission sorts and walks span widths on each pointer move
- where: src/layout/grid/strategy.ts:83 (gridStrategy.canAccept)
- scenario: Hover a panel over a capped compact dashboard with many explicitly placed panels whose stated rows are in a different order from childOrder. Admission sorts those panels from scratch, then enumerates each column covered by their spans. With cell displacement and anchored drops it also repeatedly searches and splices the sorted list. Hover admission must stay O(items), independently of span width.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/cells.ts
- size: design
- cause: compact packing order and skyline reconstruction in admission
- confidence: sure

## Tilted column seams scroll away from frozen heading rows
- where: src/layout/grid/sticky.ts:86 (stickCells)
- scenario: Wrap a scrollable, resizable tracked grid in warp with a nonzero tilt and mark its heading cells sticky on y. Once the heading row sticks, the column resize band for that row keeps scrolling vertically. The tilt pass splits the seam at row boundaries and carries sticky insets from each band or its parent seam, but grid only sets a column seam's x inset. The heading's resize band should stay at its projected heading edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing cross-axis sticky inset on per-row seam bands
- confidence: sure

## Compact displacement cannot target a flowed panel below the first row
- where: src/layout/grid/strategy.ts:193 (gridStrategy.cellAt)
- scenario: With one column, two ordinary flowed panels, compact 'up', and drop.cell 'displace', drag a third panel onto the second occupied row. The trial reserves the arrival explicitly before either flowed resident, so gravity puts it in row zero. The hit test then refuses the occupied cell because its resident has no stated cell. With drop.fit 'refuse' the drop is refused altogether, although the displacement option promises occupied cells as targets.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: design
- cause: displacement ordering only represents explicitly positioned residents
- confidence: sure

## Track seams start below the leading edge of overlapping tracks
- where: src/layout/grid/seams.ts:178 (trackSeams)
- scenario: Use resizable pixel columns and row tracks [30, 100] with gap -60. The second row starts 30px above the first and the row union runs from y=-30 to y=70. A column seam takes the union's 100px height but starts at y=0, leaving the upper 30px of the second row without a handle and extending 30px below the occupied grid.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: first track start used as the origin of an overlapping union
- confidence: sure

## End stops short of a fractional pixel track maximum
- where: src/layout/grid/seams.ts:276 (draggedTracks)
- scenario: In a 300px-wide start-aligned grid with two occupied pixel columns sized 100px and 99.6px, the first seam advertises a maximum of 200.4px. End sends the exact delta to that maximum, but dispatch rounds the requested size to 200px. Further End presses still round to 200px, leaving the seam short of its advertised maximum.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounding before honoring the keyboard endpoint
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

<!-- done: 8 findings, files read: 8 -->
