## Centered share-track seams move only half as far as the pointer
- where: src/layout/grid/seams.ts:277 (draggedTracks)
- scenario: Set three equal share columns in 300px, occupy the first two, and set `justify: 'center'`. The seam between columns two and three starts at x=250. Drag it 20px right. The pair becomes 120px/80px, and centering shifts the leading edge left by 10px, so the seam lands at x=260 while the pointer is at x=270. A 40px transfer would land it under the pointer.
- evidence: read
- severity: medium
- size: function
- cause: share drag assumes seam travel equals track growth
- confidence: sure

## A share seam can resize a locked pane through redistributed gaps
- where: src/layout/grid/seams.ts:176 (trackSeams)
- scenario: Use four equal share columns in 400px with `justify: 'between'`, with occupied columns ending at index 2. Put a resize-locked pane across columns 0 and 1 and an unlocked pane in column 2. The seam after column 2 affects only the occupied member of its share pair. Growing that member by 20px reduces each spread gap from 50px to 40px, shrinking the locked pane from 250px to 240px. The seam should be blocked by that pane's resize lock.
- evidence: read
- severity: medium
- size: function
- cause: share seam participants omit spans resized by alignment
- confidence: sure

## Cell hit testing accepts a drop that its incoming height floor pushes out
- where: src/layout/grid/strategy.ts:170 (cellAt)
- scenario: In a 200×150 grid with two columns and `overflowMode: 'unplaced'`, put ordinary panes at (0,0) and (0,1). Drop an incoming pane with `minSize.h: 100` at (1,1). The current two 75px rows pass the cell check. With the arrival counted, two rows need 200px, so layout keeps only the first row and the arriving pane is unplaced. The target should refuse that cell.
- evidence: read
- severity: medium
- size: function
- cause: pixel validation skips existing uniform rows
- confidence: sure

## A preview can accept an arrival it could not pack
- where: src/layout/grid/strategy.ts:86 (getDropPreview)
- scenario: In a bounded 3×2 grid, reserve columns 1–2 in row 0 for a 2×1 pane. Preview inserting a flowing 2×2 pane. Its four cells plus the existing two pass the area check, but there is no free 2×2 block. The returned preview says `accepted: true` and lists its own arrival as unplaced. The preview already spends the work to pack the grid and can report that the candidate has no placement.
- evidence: read
- severity: medium
- size: function
- cause: preview acceptance uses area in place of packing result
- confidence: sure

## A same-grid cell move is rejected by the fast preview and accepted by layout
- where: src/layout/grid/strategy.ts:94 (layout)
- scenario: In a 2×1 grid, put a celled pane at (0,0) and a flowing two-column pane after it, so the latter is unplaced. Preview moving the celled pane within that grid to (1,0), passing `reorder: true` and the target cell. The fast preview rejects the over-capacity projection and keeps the pane at (0,0). The layout preview moves the pane to (1,0) and marks the result as a valid preview. Wrappers relying on the layout hook get a different decision for the same move.
- evidence: read
- severity: medium
- size: function
- cause: fallback omits capacity check for explicit reorders
- confidence: sure

## Resizing validates one span and can write a different span that evicts a sibling
- where: src/layout/grid/resize.ts:169 (dispatchGrid)
- scenario: In a 2×2 grid, draw two one-cell panes A and B. Update A's stored row span to 2, then dispatch a one-column increase using the earlier layout items, as the perpendicular-update regression test does. The geometry probe approves a 2×1 A with B in the second row. The returned patch merges the new column span with the latest stored row span, making A 2×2 and leaving B unplaced. Validate the same combined span that the proposed patch will write.
- evidence: read
- severity: medium
- size: function
- cause: geometry probes use the old perpendicular span
- confidence: sure

## An end-aligned pixel seam changes resize participants during its own drag
- where: src/layout/grid/seams.ts:66 (seamAt)
- scenario: Draw two 100px pixel columns in an end-aligned 180px grid. Drag the middle separator from x=100 to x=80, bringing the pair exactly within the viewport by shrinking the first column. The next layout gives the same separator to the second column, changing its affected pane. On reversing the pointer to the right, the React handle cancels the press because its participants changed. The resize should remain usable through that boundary during one press.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: design
- cause: seam ownership switches when slack crosses zero
- confidence: sure

## The content-sizing recipe gives an empty grid a negative height
- where: src/layout/grid/tiling.ts:170 (gridTiling)
- scenario: Follow the sizing recipe under “Sizing a grid to its rows” with an ordinary 8px gap and no children. The returned row count is 0, so the documented formula gives `0 * MY_ROW_HEIGHT + 8 * (0 - 1) = -8`. The same section promises an empty grid height of zero. The recipe needs to clamp the number of gaps to zero.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: example subtracts one gap from an empty grid
- confidence: sure

## The tiling API documentation omits the viewport needed by fit orientation
- where: src/layout/grid/tiling.ts:152 (gridTiling)
- scenario: Follow the API comment and omit the container for four items with `orientation: 'fit'` and no fixed cell width. The helper returns a 2×2 tiling. In a 400×100 viewport the same grid lays out 4×1. A content-sized host using the documented call allocates two rows where layout draws one.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: viewport dependency documented only for fixed cell width
- confidence: sure

## A pixel-culling cutoff suppresses a safe row-span increase
- where: src/layout/grid/resize.ts:79 (spanLimits)
- scenario: In a 200×200 two-column grid with `overflowMode: 'unplaced'`, put a full-width one-row pane A first and a flowing pane B with a 150px minimum height second. With B in row 1, the two-row prefix needs 300px and layout retains only A in row 0. Growing A to two rows would move B to row 2. The first two rows would then contain only A and fit at 100px apiece, retaining every currently placed pane. The resize ceiling uses the old one-row cutoff and never tries that valid increase.
- evidence: read
- severity: medium
- size: function
- cause: current pixel cutoff treated as a hard row cap
- confidence: sure

## An empty grid bypasses the tiling API's promised config validation
- where: src/layout/grid/tiling.ts:170 (gridTiling)
- scenario: Call the helper for an initially empty data set with both `maxRows: 2` and `maxItems: 5`. Although the sizing guide says the helper rejects invalid grid config, it returns 0×0. The same call throws as soon as the first row of data arrives. Validate the options even when there are no items.
- evidence: read
- severity: low
- size: line
- cause: empty fast path runs before config validation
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
