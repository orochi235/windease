## Fit-oriented grid advertises a span that the resize command cannot reach
- where: src/layout/grid/resize.ts:41 (spanLimits)
- scenario: Lay out four one-cell panes in a 400×100 viewport with `orientation: 'fit', resizable: true`. The grid starts at four columns and reports a horizontal span maximum of four for the first pane. Requesting four makes both the three- and four-column candidate layouts use two rows with the same 50px shorter side, so fitting picks three columns. Dispatch rejects four because the result clamps to three. The handle advertises a maximum it cannot reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fast reach freezes the auto-fitted column count
- confidence: sure

## Grid drop admission scans prior cells for every spanning pane
- where: src/layout/grid/strategy.ts:84 (canAccept)
- scenario: Drag into a capped dashboard with many explicitly placed, nonoverlapping two-column tiles. On each pointer move, `requestedArea` scans all previously claimed spans for every tile. With enough free space to avoid the early area cutoff, doubling the tiles roughly quadruples the overlap checks, exceeding the per-move O(items) budget. Bounded compact admission also sorts cells and walks their column spans in the hover path.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/cells.ts
- size: design
- cause: exact reservation work in hover admission
- confidence: sure

## A tracked-row resize can drop visible panes from an overlapping grid
- where: src/layout/grid/seams.ts:82 (seamAt)
- scenario: Use `tracks: { rows: [200, 50] }, gap: -100, overflowMode: 'unplaced', resizable: true` in a 200px-high one-column grid with two unit panes. Both rows fit because the second sits inside the first. The first seam allows increasing the first row to 250px by counting the entire negative gap as spare space. At 250px the first row itself exceeds the viewport, and the next layout culls both panes. The seam should stop at a size that leaves the visible rows placed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: summed track lengths substitute for the occupied bounds
- confidence: sure

## A visible span handle cannot drag a pane whose trailing edge stays at the viewport boundary
- where: src/layout/grid/resize.ts:165 (dispatchGrid)
- scenario: In a resizable 200×100 grid with two columns and no fixed cell height, place A at (0,1) and B at (1,0). A starts at y=50 with height 50. Growing A to two rows gives it y=33⅓ and height 66⅔ while B remains placed. The handle advertises the legal growth and the keyboard applies it. A pointer drag of any distance cannot select it because both spans end at y=100, and ties always keep the current span.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: span selection uses only the trailing edge
- confidence: sure

## A fragmented grid can add an unnecessary column and shrink every pane
- where: src/layout/grid/tiling.ts:84 (resolveTiling)
- scenario: Set `rows: 2` with auto columns. Place a one-cell pane explicitly at (1,0), then flow a one-cell pane and a 2×2 pane in that order. The six requested cells start the grid at three columns. The explicit pane separates the free columns and the 2×2 pane cannot fit. The growth step adds two columns for its four cells, yielding five. Four columns already fit every pane because the large pane can use columns 2 and 3. The fifth column is empty and reduces the uniform cell width from a quarter of the viewport to a fifth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: width growth assumes the missing pane cannot reuse empty cells
- confidence: sure

## Grid configuration diagnostics flag caps that a track list already overrides
- where: src/layout/grid/strategy.ts:76 (gridStrategy.configConflicts)
- scenario: Inspect `{ tracks: { cols: [100, 100] }, maxCols: 4, maxItems: 6 }` with the grid's config checker. The runtime uses two columns from the track list, ignores maxCols, and honors maxItems. The checker instead reports a mutually exclusive pair because only a top-level cols key marks maxCols as ignored. The equivalent configuration with `cols: 2` correctly reports maxCols as ignored.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: diagnostic omits the track-list dimension fallback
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

<!-- done: 6 findings, files read: 8 -->
