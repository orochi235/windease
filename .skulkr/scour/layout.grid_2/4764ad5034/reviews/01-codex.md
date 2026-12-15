## Span handles miss columns the grid can add when only its rows are fixed
- where: src/layout/grid/resize.ts:24 (spanLimits)
- scenario: Lay out two ordinary panes with `{ rows: 1, resizable: true }`. The two-column packing is full, so the horizontal span handle disappears. Giving the first pane a two-column span directly produces a three-column grid with both panes still visible. The same resize is available when a generous `maxCols` is added.
- evidence: read
- severity: medium
- size: design
- cause: only explicitly capped auto column counts qualify for probes that can add columns
- confidence: sure

## Grid span handles lose the pointer's initial grab offset
- where: src/layout/grid/resize.ts:128 (dispatchGrid)
- scenario: In a grid of 10px cells, grab a trailing seam 5px inside its padded React hit area on the outward side and move 1px outward. Its span immediately jumps from one to two cells because dispatch rounds 16px. The handle provides the initial offset, so the intended 1px movement should leave the span at one.
- evidence: read
- severity: medium
- size: line
- cause: quantization uses the raw pointer coordinate
- confidence: sure

## Span bounds advertise a minimum the same handle refuses to reach
- where: src/layout/grid/resize.ts:140 (dispatchGrid)
- scenario: Use a 4×2 grid capped by `maxRows: 2`, with a unit cell at (1,0), a two-column cell at (2,1), then flowing A with a two-column span and B with a two-row span. A fits at (2,0) and B at (0,0). A's handle advertises 1 as its minimum and reports that it is above minimum. Dragging left or pressing Home refuses 1 because A would move to (0,0) and displace B. The handle should expose the actual reachable range.
- evidence: read
- severity: medium
- fix: src/layout/grid/layout.ts
- size: function
- cause: the advertised lower bound ignores the survivor check used for shrinking
- confidence: sure

## Uncapped row handles stop at the pane count even when many visible rows are free
- where: src/layout/grid/reach.ts:235 (spanReacher)
- scenario: In a one-column grid with 30px fixed-height cells and two explicit panes at rows 0 and 9, the first pane can span nine rows without hitting the second. Its vertical handle stops at two rows, leaving rows 2–8 unreachable through resize even though they already exist on screen.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: function
- cause: the row reach ceiling ignores the occupied grid's row extent
- confidence: sure

## An end-aligned seam resizes the wrong track while the grid overflows
- where: src/layout/grid/seams.ts:59 (seamAt)
- scenario: Two 100px columns in a 150px viewport with `justify: 'end'` overflow and start at x=0. Drag their boundary from x=100 to x=80. The code makes the second track 120px or clamps it at 100px. Either way the boundary remains at x=100. In the overflowing region it should move with the trailing edge of the first track.
- evidence: read
- severity: medium
- size: design
- cause: end alignment uses the fitted-grid resize rule even when its offset is disabled
- confidence: sure

## Pixel seam travel ignores the width absorbed by earlier share tracks
- where: src/layout/grid/seams.ts:210 (draggedTracks)
- scenario: In a 300px scrolling grid with columns `[{ share: 1 }, 100, 100]`, drag the middle pixel track's seam from x=200 to x=220. It writes 120px while the leading share shrinks to 80px, so the seam stays at x=200. Moving it to x=220 requires 220px in the middle track. Repeated mousemoves can change the stored width while the handle stays still.
- evidence: read
- severity: medium
- size: function
- cause: the inverse pointer calculation models alignment but omits redistribution to shares
- confidence: sure

## A collapsed rail removes the resize handle from the open track before it
- where: src/layout/grid/seams.ts:147 (trackSeams)
- scenario: With start alignment, put an ordinary pane in a 100px column and a collapsed 20px rail in the next column. There is room to grow the first column. Dragging the boundary would only change that first column's pixel width and shift the rail, preserving the rail's extent. The boundary has no handle because the following track is held.
- evidence: read
- severity: medium
- size: function
- cause: both handle creation and dispatch reject any boundary adjacent to a held track
- confidence: sure

## Compact cell hit-testing accepts a span the compact grid cannot place
- where: src/layout/grid/strategy.ts:86 (cellAt)
- scenario: In a `cols: 1, maxRows: 2, fill: false, compact: 'up'` grid, a pane occupies row 0. Drag a two-row pane from another container onto empty row 1. The hit-test clips the incoming span to one row and returns the cell. Compact layout keeps the two-row span, settles it below the existing pane, and puts it in `unplaced` because it would need row 2.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: cell hit-testing and area acceptance use non-compact row clipping
- confidence: sure

## Compact tiling lets an unpinned pane take the last slot from a pinned pane
- where: src/layout/grid/tiling.ts:71 (resolveTiling)
- scenario: With `cols: 1, compact: 'up', maxItems: 1`, put an unpinned pane at (0,0) and a pinned pane at (0,1). The priority pass sends the pin first, but gravity re-sorts by stated row before applying the item cap, admits the unpinned pane, and leaves the pin unplaced. The pin should survive the capacity cutoff while gravity still determines placement.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: design
- cause: compact reservation uses gravity order for capacity selection
- confidence: sure

## A tracked row resize can grow through another row's minimum and unplace it
- where: src/layout/grid/seams.ts:72 (seamAt)
- scenario: Give a 200px-high grid two occupied rows, `tracks.rows: [100, { share: 1 }]`, `overflowMode: 'unplaced'`, and give the second pane an 80px height floor. The first seam advertises 200px as its maximum and can write 150px. The share row stays at 80px and is removed by the 200px cutoff. The first row has only 120px available while keeping the second row at its floor.
- evidence: read
- severity: medium
- size: function
- cause: non-scroll pixel resize room reserves other pixel tracks and gaps but omits live share floors
- confidence: sure

## An unpinned explicit cell can use the space a pinned span needs
- where: src/layout/grid/tiling.ts:71 (resolveTiling)
- scenario: In a two-column grid capped at one row, a pinned flowing pane spans both columns and an unpinned pane specifies cell (0,0). The explicit reservation succeeds and the pin disappears. The pin fits by itself and should win the capacity race, as it does when both panes use flow.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: design
- cause: pin priority reserves item-count slots but leaves explicit reservations ahead of pinned flow in the spatial budget
- confidence: sure

## A span resize indirectly changes the height of a resize-locked sibling
- where: src/layout/grid/resize.ts:155 (dispatchGrid)
- scenario: Put two panes side by side in a two-column grid that divides its height among occupied rows. Lock the second pane's resize and grow the first pane to span both columns. The sibling wraps to a new row and gets half its original height. The handle's affected list only names the first pane, so the documented guard for panes a gesture would resize misses the sibling.
- evidence: read
- severity: medium
- fix: src/layout/grid/layout.ts
- size: design
- cause: span affordances describe the placement write without accounting for the reflow's new pane sizes
- confidence: sure

## Adding a column track list silently removes the configured row cap
- where: src/layout/grid/strategy.ts:48 (gridStrategy.configConflicts)
- scenario: Use `{ rows: 1, tracks: { cols: [100, 100] } }` with three unit panes. The config checker only reports an ignored `rows` when `cols` is explicitly set, but layout and acceptance treat the track-list length as explicit `cols`. The third pane goes into a second row and the cap is silently ignored. The same configuration should either honor the cap or report the conflict so the caller can use `maxRows`.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: design
- cause: inferred columns trigger explicit-column precedence without matching config validation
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

<!-- done: 13 findings, files read: 8 -->
