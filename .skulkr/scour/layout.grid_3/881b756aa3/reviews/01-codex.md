## A pixel seam remains draggable immediately before a collapsed track
- where: src/layout/grid/seams.ts:56 (seamAt)
- scenario: In a resizable grid with `tracks.cols: [100, 100]`, put one child in each column and have the collapse policy hold the second at 20px. In a 300px viewport with default justification, the seam after the first column is still emitted and resizes that column. The README's grid collapse contract says the seams on both sides of a held track are suppressed. The same predicate governs drawing and dispatch.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pixel seam checks its leading track but omits the held trailing neighbor
- confidence: sure

## Unoccupied trailing tracks block growth of a visible pixel column
- where: src/layout/grid/seams.ts:91 (seamAt)
- scenario: In a 100px grid with two children, use `resizable: true`, `tracks.cols: [20, { share: 1 }, 60]`, no gap and `overflowMode: 'unplaced'`. Give the second child a 20px minimum width. The first two tracks occupy only 40px and the third is empty. The first seam caps growth at 20px because its budget includes the empty 60px track. Growing the first track to 50px would still leave the second at its 20px floor and keep all occupied columns within the frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam budget includes unused track extent beyond the occupied boundary
- confidence: sure

## An overlapping track can put the next frozen column outside the viewport
- where: src/layout/grid/sticky.ts:25 (stickyInsets)
- scenario: Set `tracks.cols: [20, 100, 300]`, `gap: -30`, `overflowMode: 'scroll'`, and mark the first two columns sticky on x. The second track begins 10px before the first. Its sticky inset is therefore -10px, so even after it sticks during horizontal scrolling its first 10px stay outside the viewport. Strip's sticky stacking clamps the same backward step to zero to keep the next frozen pane at or inside the leading edge.
- evidence: read
- severity: low
- fix:
- size: line
- cause: negative track advance subtracts from the frozen stack inset
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 3 findings, files read: 6 -->
