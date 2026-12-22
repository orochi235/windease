## Direct grid previews accept a clipped span even in strict cell-drop mode
- where: src/layout/grid/strategy.ts:32 (previewLayout)
- scenario: Call the strategy's documented direct LayoutPreview entry point with a two-column pane and a cell in the last column of a three-column grid configured with `drop: { cell: true, fit: 'refuse' }`. The preview marks the pane accepted and draws it one column wide because it only checks whether the pane has any placement. A pointer hit on that same cell rejects the drop because the requested two columns do not fit.
- evidence: read
- severity: medium
- size: function
- cause: preview acceptance omits the strict span check
- confidence: sure

## Between alignment hides a terminal pixel seam that can grow into scroll overflow
- where: src/layout/grid/seams.ts:68 (seamAt)
- scenario: Two occupied 100px column tracks in a 300px-wide resizable grid with `justify: 'between'` and `overflowMode: 'scroll'` put the last seam at x=300. The code omits the seam because the grid currently has distributed space. Increasing the last track to 250px is within the 300px resize budget and would put that seam at x=350, allowing the user to grow the track into scroll overflow as with other pixel tracks.
- evidence: read
- severity: medium
- size: function
- cause: seam suppression checks current slack instead of projected travel
- confidence: sure

## A pane excluded by the item cap can shrink every visible cell
- where: src/layout/grid/tiling.ts:38 (resolveTiling)
- scenario: A responsive grid with `maxItems: 1` and default fill has two unpinned one-cell panes, first explicitly at column 0 and second at column 9 in the same row. The first pane wins the cap, and the second is unplaced. Adding the second pane nevertheless shrinks the first pane's width from the whole viewport to one tenth of it. The second pane's explicit reach expands the final tiling even though the item cap excludes it.
- evidence: read
- severity: medium
- size: function
- cause: final column count includes explicit reach of cap losers
- confidence: sure

## A sticky spanning pane and its seams freeze at different scroll offsets when tracks overlap backwards
- where: src/layout/grid/sticky.ts:60 (stickCells)
- scenario: In a tracked grid with columns `[30, 100]` and gap `-60`, put a pane spanning both columns on `sticky: 'x'`. The second track starts 30px before the first, so the pane's bounding rect starts at x=-30. The pane gets inset 0 from the first track, while the seams get insets relative to the track starts. At visible x=0 the pane is moved 30px right and the seams receive no corresponding move. The seam must stay registered to the pane when it freezes.
- evidence: read
- severity: low
- size: function
- cause: pane inset ignores its bounding rect's offset from its first track
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 4 findings, files read: 6 -->
