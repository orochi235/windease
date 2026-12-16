## A row-span drag uses different snap points after adding a row
- where: src/layout/grid/resize.ts:147 (dispatchGrid)
- scenario: Put two one-cell panes side by side in a 100 px-high resizable grid with two columns and automatic row heights. The first pane's bottom handle starts at y=100. Drag it to y=151 to set span.rows to 2. The two rows now measure 50 px each. Drag back to y=100 and the span stays at 2, even though that was the starting pointer position and originally selected 1. The reverse threshold has moved from y=150 to y=75 during the same gesture.
- evidence: read
- severity: medium
- size: design
- cause: Pointer quantization uses the repacked grid's stride on each move
- confidence: sure

## A share seam lags the pointer when one of its columns is unused
- where: src/layout/grid/seams.ts:257 (draggedTracks)
- scenario: Use three equal share columns in a 300 px-wide resizable grid, occupy the first two columns, and justify center. The seam after column two starts at x=250. Drag it to x=270. Column two grows by 20 px, but the grid's leading offset shrinks by 10 px, so the seam lands at x=260. Enough share remains in the third column to reach x=270 with a 40 px transfer.
- evidence: read
- severity: medium
- size: function
- cause: Share dispatch assumes one pixel of track growth moves the seam one pixel
- confidence: sure

## Fixed-height overflow can make a content-sized host see two grid row counts
- where: src/layout/grid/tiling.ts:171 (gridTiling)
- scenario: Give a 100 px-high host two children, one column, 60 px cells and overflowMode 'unplaced'. The public gridTiling call with that viewport returns two rows, but layout places only the first child and draws only one row. A host using the advertised tiling to size its rendered grid reserves an extra row.
- evidence: read
- severity: low
- size: design
- cause: The public tiling helper stops before the shared pixel-culling pass
- confidence: sure

## Arrow keys cannot move a span across a hole in its available sizes
- where: src/layout/grid/resize.ts:164 (dispatchGrid)
- scenario: Use a resizable five-column grid capped at three rows. Reserve columns 1–4 in row 0 and columns 0–2 in row 1. In flow order put pane A at 1×1 and pane B at 2×2. A fits in row 0 and B fits in columns 3–4 of rows 1–2. Growing A to width 2 puts it in B's way, but width 3 puts A at the start of row 2 and leaves B intact. The handle advertises a maximum of 3, yet Right keeps requesting 2 and reverts to 1 on every press. End can reach 3.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx if the keyboard event needs to distinguish a step from pointer movement
- size: function
- cause: A blocked keyboard step searches back toward the current span
- confidence: sure

## A share seam resizes a locked pane by changing the gap inside its span
- where: src/layout/grid/seams.ts:176 (trackSeams)
- scenario: Use four equal share columns in a 400 px-wide grid with justify 'evenly'. A resize-locked pane spans columns 0 and 1, a second pane occupies column 2, and column 3 is empty. Move the seam between columns 2 and 3 by a 20 px share transfer toward column 2. The extra gap inside the locked pane shrinks from 25 to 20 px, so its width changes from 225 to 220 px even though neither of its tracks changed size. The host permits the drag because the locked pane is missing from affects.
- evidence: read
- severity: medium
- size: function
- cause: Gap-induced span changes are checked only for pixel seams
- confidence: sure

## A floor-bound locked share blocks a pixel seam that cannot resize it
- where: src/layout/grid/seams.ts:178 (trackSeams)
- scenario: In a 300 px-wide resizable scroll grid, use tracks [100, {share: 1}, {share: 3}] and a 100 px minimum width. Lock the occupant of the first share track. Shrinking the 100 px pixel track to any permitted value leaves the locked track at its 100 px floor and gives the reclaimed width to the final track. The first seam is suppressed because affects includes the locked track anyway.
- evidence: read
- severity: medium
- size: function
- cause: Every unheld share is reported as affected regardless of its projected width
- confidence: sure

## A compact drop into a panel's lower rows fails to displace it
- where: src/layout/grid/strategy.ts:141 (gridStrategy.cellAt)
- scenario: In the Grafana preset, drag CPU Busy into the second grid row covered by Sys Load, at Sys Load's column. The drop supplies row 2 and a new displacement priority, but Sys Load's stored row is 1. Compaction sorts by row before priority, so Sys Load keeps its position and CPU Busy lands underneath it. The same drop into the first row of Sys Load displaces it.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: design
- cause: The priority used to displace an occupied pane only breaks ties on stored row
- confidence: sure

## A fit-required cell drop accepts an arrival that its own height makes unplaced
- where: src/layout/grid/strategy.ts:170 (gridStrategy.cellAt)
- scenario: In a 200×100 grid with two columns, overflowMode 'unplaced', and drop {cell: true, fit: 'refuse'}, put a one-cell pane with no minimum in column 0 and drag a one-cell pane with minSize.h=120 into the empty column 1. The existing 100 px row passes the hit test, and the drop is accepted. The incoming floor then makes the sole row exceed the viewport, so the committed layout unplaces both panes.
- evidence: read
- severity: medium
- size: function
- cause: The pixel trial runs for compact drops and new tracked rows only
- confidence: sure

## Fast and regular previews disagree about an over-capacity same-grid cell drop
- where: src/layout/grid/strategy.ts:94 (gridStrategy.layout)
- scenario: Use two columns and maxRows=1, with an explicit 1×1 pane in column 0 and a flowing pane requesting width 2. Preview moving the explicit pane to column 1 within the same grid. getDropPreview rejects its three cells of demand against capacity two and keeps the pane at column 0. Calling layout with the same cell preview and reorder=true bypasses the capacity check and shows an accepted preview in column 1. Cell previews must receive the same capacity decision on both entry points.
- evidence: read
- severity: medium
- size: function
- cause: The regular path exempts every reorder while the fast path exempts index reorders only
- confidence: sure

## Headless grid focus can select a collapsed container
- where: src/layout/grid/strategy.ts:64 (gridStrategy.shownChildren)
- scenario: Use a one-column grid with an open pane followed by a focusable empty group whose collapse policy returns extent 0. Without a viewport, shownChildren returns both ids and focus traversal can select the collapsed group. Give the same grid a viewport and its collapsed rail is excluded. This collapse can already be determined from the cell reservations because the group is the sole occupant of its row.
- evidence: read
- severity: medium
- size: function
- cause: The headless visibility branch returns reservations without checking held tracks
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

<!-- done: 9 findings, files read: 8 -->
