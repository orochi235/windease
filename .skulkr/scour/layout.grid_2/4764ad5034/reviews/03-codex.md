## A pixel seam between share tracks moves only part of the pointer distance
- where: src/layout/grid/seams.ts:212 (draggedTracks)
- scenario: Lay out three occupied columns with tracks [{ share: 1 }, 100, { share: 1 }] in 300px. Drag the seam after the middle track from x=200 to x=220. It sets the middle width to 120px, but both shares shrink to 90px, so the seam lands at x=210. The pointer target is reachable with a 140px middle track.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: Pixel seam travel omits redistribution to preceding shares.
- confidence: sure

## An end-aligned seam resizes an unused column without moving
- where: src/layout/grid/seams.ts:58 (seamAt)
- scenario: Lay out one pane with 400px of width, justify 'end', and three 100px pixel columns. The first column ends at x=400. Its seam edits the second column, which is outside the occupied extent used for alignment. A leftward drag changes config while the seam and the pane stay put. The seam should only be offered if it can move.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: End alignment selects the next configured track without checking the occupied extent.
- confidence: sure

## An end-aligned pixel seam moves the wrong track while overflowing
- where: src/layout/grid/seams.ts:58 (seamAt)
- scenario: With 150px of width, two occupied 100px pixel columns, and justify 'end', the first seam sits at x=100 because overflowing content starts at the leading edge. Dragging the seam right to x=120 shrinks the second track to 80px and leaves the seam at x=100. Growing the first track to 120px would put the boundary under the pointer.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: The end-aligned track choice assumes alignment slack while the axis is overflowing.
- confidence: sure

## Growing a pixel row seam can remove the neighboring share row
- where: src/layout/grid/seams.ts:72 (seamAt)
- scenario: In a 200px-tall grid with one column, two panes, row tracks [100, { share: 1 }], a 60px minimum height on the second pane, and overflowMode 'unplaced', the first seam advertises 200px as its maximum. Drag it to 180px and the second row still needs 60px, so layout removes that pane. The seam should stop at 140px to keep the adjacent row visible.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: The pixel track bound budgets for fixed tracks and gaps but omits share floors.
- confidence: sure

## A span resize can evict a pane at an intermediate value below the advertised maximum
- where: src/layout/grid/resize.ts:140 (dispatchGrid)
- scenario: Use cols 5 and maxRows 2 with three flow panes in order: A is 1×1, B is 3×1, and C is 1×2. At A's initial width all fit. A can grow to three columns because B then wraps to row 1 and C fits in column 3. Press Right once on A's width handle and dispatch accepts width two without checking it. A and B now occupy the entire first row, so C disappears. Each committed span should preserve the panes that were already placed.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: Fast dispatch treats the largest feasible span as an unbroken interval.
- confidence: sure

## Grid resize handles jump when the pointer grabs off center
- where: src/layout/grid/resize.ts:125 (dispatchGrid)
- scenario: In a two-column grid with 8px fixed cells, press 3px to the right of a one-cell pane's trailing resize line and move 1px right. The raw pointer is now 4px beyond that line and rounds to a two-cell span, although the gesture moved only 1px. The React binding supplies the starting offset for span handles, but the grid ignores it. Pixel track seams have the same issue at src/layout/grid/seams.ts:209, where the initial off-center grab is incorporated into the first write.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: Pointer resolution does not preserve the initial grab point relative to the seam.
- confidence: sure

## Compact grids offer cell drops that put the dropped pane into unplaced
- where: src/layout/grid/strategy.ts:86 (gridStrategy.cellAt)
- scenario: Use compact 'up', cols 2 and maxRows 3. A two-row pane at (0,0) and a three-row pane at (1,0) leave (0,2) visibly empty. Drag in a three-row pane and hover there. The hit test clips its span to one row and returns the cell. The capacity check also budgets it as one row. Compact packing keeps its full three-row span and cannot fit it below the two-row pane, so the accepted drop disappears into unplaced.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: Cell targeting and capacity apply edge clipping that compact packing does not use.
- confidence: sure

## The grid preview accepts a same-parent cell drop that the drag engine rejects
- where: src/layout/grid/strategy.ts:67 (gridStrategy.getDropPreview)
- scenario: Use cols 2 and maxRows 1, with A explicitly in column 0 and a two-column flow pane B already unplaced. Hover A over empty column 1 in the same grid. The grid preview accepts because this is a reorder, but DragEngine runs canAccept for same-parent cell intents and rejects because the two items ask for three cells. The preview verdict should agree with the drop verdict.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: The preview's reorder shortcut also covers explicit cell intents.
- confidence: sure

## Compact tiling gives an unpinned cell the last item slot ahead of a pinned pane
- where: src/layout/grid/tiling.ts:71 (resolveTiling)
- scenario: Use cols 2, maxItems 1, and compact 'up' with an unpinned pane at (0,0) and a pinned pane at (1,0). Both cells fit and do not collide. Compact reservation sorts by stated row and column ahead of the cap, so the unpinned pane consumes the only slot. The pinned pane should survive the item cap as it does without compact.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: Compact reservation conflates gravity order with capacity priority.
- confidence: sure

## A distributed gap lets a track seam resize a locked spanning pane
- where: src/layout/grid/seams.ts:150 (trackSeams)
- scenario: Use three 100px pixel columns in a 400px grid with justify 'between'. Pane A occupies column 0 and a pane with lock.resize spans columns 1 and 2. The seam after column 0 lists only A in affects, so the host allows the drag. Growing column 0 to 120px reduces the distributed gaps from 50px to 40px and shrinks the locked pane from 250px to 240px. Its lock should suppress that seam.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: The affected-pane list omits spans resized by redistributed gaps.
- confidence: sure

## Share seam travel ignores alignment when a trailing column is empty
- where: src/layout/grid/seams.ts:110 (seamAt)
- scenario: Use two equal share columns in a 400px viewport, one pane in column 0, and justify 'center'. Its seam starts at x=300. Drag it to x=320 and the first column grows from 200px to 220px while its origin shifts from x=100 to x=90. The seam lands at x=310, although a 240px first column would put it under the pointer.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: Share seams assume that trading width leaves the alignment origin fixed.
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
