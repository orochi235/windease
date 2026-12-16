## A centered span handle changes span at different points depending on drag direction
- where: src/layout/grid/resize.ts:148 (dispatchGrid)
- scenario: In a 300px viewport with three fixed 100px columns and center justification, a single pane's trailing edge is at x=200 for span 1 and x=250 for span 2. At pointer x=230 with zero grab offset, the one-column pane stays at span 1 and the two-column pane stays at span 2. The same pointer position should select the same span within the gesture, using the positions the candidate spans actually render.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pointer quantization uses the current span's aligned origin
- confidence: sure

## An auto-width grid can lay out a wider explicit pane than its resize handle allows
- where: src/layout/grid/resize.ts:27 (spanLimits)
- scenario: Enable resize on a default auto grid and give its only pane cell (0,0) and a one-column span. The width ceiling is one and there is no width handle. Writing a two-column span for that same explicit pane makes the tiling grow to two columns, so the resize limit should allow that change.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: horizontal growth detection requires a row cap
- confidence: sure

## A share seam next to an empty centered track only moves half the drag distance
- where: src/layout/grid/seams.ts:257 (draggedTracks)
- scenario: Center one pane in a 300px grid with three equal share columns. The pane starts at x=100 and its seam at x=200. Drag to x=220. The first column grows to 120px, the centering offset becomes 90px, and the seam lands at x=210. Inverting the aligned geometry can put the seam at x=220 on that move.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: share dispatch uses raw pointer travel as track growth
- confidence: sure

## A cell can be offered even though the incoming pane's floor removes its row
- where: src/layout/grid/strategy.ts:169 (cellAt)
- scenario: Use a 200×100 grid with two columns, two share rows, and `overflowMode: 'unplaced'`. Put one existing pane with no floor in each row's left cell. Hover an incoming pane with a 70px minimum height over the bottom right cell. The hit is offered because the span ends within the drawn rows. In the prospective layout the floor applies to both rows, the required height is 140px, and the bottom row including the arrival is unplaced. The cell hit should be refused.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: trial only projects tracked rows beyond the current extent
- confidence: sure

## Direct layout previews bypass the capacity check for same-grid cell drops
- where: src/layout/grid/strategy.ts:94 (layout)
- scenario: Use two columns and one capped row. Place a one-column pane explicitly in column zero and have a flowed pane requesting both columns. Preview moving the explicit pane to column one with `reorder: true`. `getDropPreview` rejects this over-capacity cell change, as covered by cell-drop.test.ts, but the direct layout preview reports it as an active preview and lays out the pane in column one.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: cell previews skip the direct layout capacity check when reordering
- confidence: sure

## Empty trailing pixel columns prevent an occupied column from growing
- where: src/layout/grid/seams.ts:83 (seamAt)
- scenario: In a 300px viewport with pixel columns [100, 400] and one pane in column zero, the layout reports no width overflow because only the first column is occupied. Its seam nevertheless advertises a maximum of 100px and refuses a rightward drag. The pane can grow within the remaining viewport without producing any overflow.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: growth budget charges trailing unoccupied pixel tracks
- confidence: sure

## A compact displace drop below a pane can insert above it
- where: src/layout/grid/strategy.ts:149 (cellAt)
- scenario: Start with one pane explicitly stored at row 5 of a one-column grid with `maxRows: 2`, `fill: false`, `compact: 'up'`, and `drop.cell: 'displace'`. Gravity renders the existing pane at row zero. Drop a new 1×1 pane over the empty second row. The hit returns stored row 1, which sorts ahead of stored row 5. The arrival lands at row zero and pushes the original down, despite the target row being empty.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: displace path skips translation from displayed row to gravity order
- confidence: sure

## The gridTiling API comment omits the viewport dependency for fit orientation
- where: src/layout/grid/tiling.ts:154 (gridTiling)
- scenario: A content-sized host follows the API comment and omits the container for ten panes with `orientation: 'fit'` and no fixed cell width. It gets four columns from the wide fallback. Laying out the same panes in a 300×450 viewport uses three columns, so the host sizes for three rows while the layout needs four.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: API comment only lists fixed width as viewport-dependent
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
