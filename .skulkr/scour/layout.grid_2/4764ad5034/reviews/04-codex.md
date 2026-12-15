## Compact layout lets an unpinned explicit cell consume the last slot ahead of a pinned pane
- where: src/layout/grid/tiling.ts:71 (resolveTiling)
- scenario: With `cols: 2, maxItems: 1, compact: 'up'`, give A an explicit cell and pin flowing B. The priority pass forwards the pin-first list to compact reservation, which spends the only slot on celled A before visiting B. B should survive under the same capacity priority as in the ordinary noncompact grid.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: compact cell reservation spends the cap before accounting for flow pins
- confidence: sure

## A centered seam under-tracks the pointer when trailing share columns are empty
- where: src/layout/grid/seams.ts:55 (seamAt)
- scenario: Use a 500px-wide grid with `justify: 'center'`, tracks `[100, { share: 1 }, { share: 1 }]`, two 1-cell children and no gap. The first seam starts at x=200. Move the pointer to x=220 and release. The track becomes 120px, the first share becomes 190px and the origin becomes 95px, so the seam lands at x=215 instead of x=220.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: pixels-to-travel calculation assumes live shares eliminate alignment slack
- confidence: sure

## A share seam can write positive weights as zero
- where: src/layout/grid/seams.ts:249 (draggedTracks)
- scenario: In a 200px row with two equal share tracks declared as `{ share: 0.00001 }` each, dragging the internal seam 20px writes two zero shares. The next layout treats both as implicit tracks and the seam returns to its starting point. Equal positive shares should resize the same way at any common scale.
- evidence: read
- severity: low
- fix: src/layout/grid/tracks.ts
- size: function
- cause: fixed decimal rounding of relative weights
- confidence: sure

## Growing to an intermediate span can evict a pane even when the maximum span fits
- where: src/layout/grid/resize.ts:142 (dispatchGrid)
- scenario: In a resizable grid with `cols: 3, maxRows: 4`, put four flowing panes in order with spans 1×1, 1×2, 3×1 and 1×2. The first pane can grow to width 3 with everyone placed. Growing it one step to width 2 puts the second pane in the last column of the top two rows and the full-width third pane in row 2, leaving no two consecutive free rows for the fourth pane. Dispatch accepts width 2 because the fast bound is 3. It should preserve the fourth pane, as the resize limit promises.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: maximum feasible span treated as a contiguous range
- confidence: sure

## An end-aligned seam can stay still while a drag changes the neighboring track
- where: src/layout/grid/seams.ts:59 (seamAt)
- scenario: In a 200px-wide scrolling grid with `justify: 'end'`, two occupied pixel columns of 100px and 150px have their seam at x=100 because overflowing axes are start-aligned. Drag that seam 20px right. It shrinks the second column to 130px and stays at x=100, even though growing the first column would have moved the seam with the pointer.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: end-alignment resize rule applied while overflow disables alignment
- confidence: sure

## A compact-grid cell drop can displace a pane into the cell the pointer targeted
- where: src/layout/grid/strategy.ts:105 (gridStrategy.cellAt)
- scenario: In a two-column compact grid, give A and B stored cells (0,10) and (1,10), and give C cell (0,20). They display at (0,0), (1,0) and (0,1). Drag A into the empty visible cell (1,1). The hit test accepts (1,1) as A's stored cell, so gravity now sorts A before B and places A at (1,0), pushing B into the target. The cell hit test should resolve an intent that puts A below B or decline the cell intent.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: design
- cause: visible row coordinates used as stored gravity order
- confidence: sure

## A one-row grid with room to add columns can have no horizontal resize handle
- where: src/layout/grid/resize.ts:39 (spanLimits)
- scenario: Render two flowing 1×1 panes with `rows: 1, resizable: true` in a 300px-wide grid. Both horizontal handles are absent because the fast probe freezes the column count at 2. Giving the first pane a two-column span through placement instead grows the grid to three columns and displays the panes at 200px and 100px, preserving both. The seam should allow that resize too.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: reach freezes a dimension that the tiler grows in response to the requested span
- confidence: sure

## Dragging a pixel row can evict a share row whose minimum still fits
- where: src/layout/grid/seams.ts:77 (seamAt)
- scenario: Give a 200px-tall, one-column grid `overflowMode: 'unplaced'` and row tracks `[60, { share: 1 }]`. The second pane has an 80px minimum height. The first seam advertises 200px as its maximum, so dragging it to 150px drops the second pane. The usable maximum with both panes visible is 120px, leaving the second track its 80px floor.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: pixel track maximum reserves fixed tracks and gaps but omits share floors
- confidence: sure

## An end-aligned separator announces a different track from the one it resizes
- where: src/layout/grid/seams.ts:167 (trackSeams)
- scenario: In a 300px-wide grid with two 100px tracks and `justify: 'end'`, the handle between them is announced as “resize column 1.” Its value, resize lock, and config write all belong to column 2 because the far edge is anchored. A keyboard or screen-reader user is told to resize the wrong column.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: accessible label uses seam index instead of the changing track index
- confidence: sure

## The grid preview can reject a drop approved by the target's acceptance policy
- where: src/layout/grid/strategy.ts:67 (gridStrategy.getDropPreview)
- scenario: Use a grid with `maxItems: 1`, one ordinary pane, and a target `acceptPolicy` that explicitly allows a pinned incoming pane. The drag engine accepts the drop and the committed grid admits the pin ahead of the old pane. The preview rechecks the capacity count, returns `accepted: false` and shows the old grid, so the user sees no layout preview for the drop that will commit.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/react/dnd/useDropPreview.ts, src/layout-types.ts
- size: design
- cause: approved hover verdict is discarded before the strategy recalculates capacity
- confidence: sure

## Grid acceptance counts occupied compact cells as free capacity
- where: src/layout/grid/strategy.ts:54 (gridStrategy.canAccept)
- scenario: Use `cols: 2, maxRows: 1, compact: 'up'` with A and B stored at (0,10) and (1,10). Both occupy row 0 after compaction. Drag in a third one-cell pane for a normal insert. The acceptance test clips both stored cells out of the requested area and approves the drop. Layout retains A and B and sends the newcomer to `unplaced`. The bounded area check should count the compact grid's celled panes even when their stored rows are below the cap.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: noncompact cell clipping used by the compact capacity check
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

<!-- done: 11 findings, files read: 8 -->
