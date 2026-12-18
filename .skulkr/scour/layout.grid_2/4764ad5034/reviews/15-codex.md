## Grid drop acceptance does superlinear packing work on pointermove
- where: src/layout/grid/strategy.ts:83 (canAccept)
- scenario: Drag a panel into a capped dashboard populated with ordinary two-cell panels that have explicit cells. Without gravity, each explicit span is checked against the list of earlier spans, so mutually disjoint spans take quadratic work on every acceptance check. With gravity, acceptance sorts the explicit cells, and displaced cells with stored anchors add repeated searches and splices. The hot path is required to stay O(items).
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts, src/layout/grid/cells.ts
- size: design
- cause: per-hover ordering and collision checks
- confidence: sure

## A span handle cannot shrink a pane whose trailing edge stays at the viewport edge
- where: src/layout/grid/resize.ts:165 (dispatchGrid)
- scenario: Render one pane with span.rows = 2 in a 200px-high grid with cols: 1 and resizable: true. The bottom handle reports a minimum of 1, but dragging it upward never writes the smaller span. The current two rows are 100px each and the proposed single row is 200px, so both candidates end at y=200 and the tie always preserves the current span. A keyboard step can shrink it, but the advertised pointer handle needs a way to select the smaller span too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coincident rendered edges make a span unreachable
- confidence: sure

## A row seam jumps when shrinking brings a culled row back
- where: src/layout/grid/seams.ts:97 (seamAt)
- scenario: Use one column, row tracks [100, 100, 100], one pane per row, a 250px viewport, align: 'end', and overflowMode: 'unplaced'. The third row is culled and the first seam starts at y=150. Drag it to y=200. The two-row projection says shrinking the second track to 50px will put it there. The committed layout brings back the third row, uses the full 250px, and puts the first seam at y=100. The drag should account for the row that will return when inverting the seam position.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: function
- cause: drag projection reuses the old row cutoff
- confidence: sure

## Arrow keys move a distributed share seam opposite the pointer
- where: src/layout/grid/seams.ts:271 (draggedTracks)
- scenario: Put two one-cell panes in a 300px-wide grid with three equal share columns and justify: 'between'. The seam after column 2 is at x=350. ArrowRight grows column 2 and reduces column 3, shrinking the distributed gaps and moving the seam left. Dragging the same seam right instead shrinks column 2. Horizontal arrow keys should move that seam in their stated direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard delta bypasses the rendered-motion inversion
- confidence: sure

## Implicit tracked columns cause a false capacity conflict diagnostic
- where: src/layout/grid/strategy.ts:75 (gridStrategy.configConflicts)
- scenario: Configure tracks.cols: [100, 100], maxCols: 2, and maxItems: 2. The track list supplies an effective fixed column count, so readDims ignores maxCols and layout accepts the combination. The config checker still reports maxCols as exclusive with maxItems because its only blocker for maxCols is the explicit cols key. The diagnostic should agree with the dimension reader.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: conflict rules omit the track-list column source
- confidence: sure

## A cell drop is rejected before it can move a culled pane out of its footprint
- where: src/layout/grid/strategy.ts:137 (cellAt)
- scenario: Use two columns, a 200px-high viewport, and overflowMode: 'unplaced'. Place a normal explicit pane at (0,0) and an auto-flow pane spanning both columns with minSize.h = 120. The wide pane flows to row 1 and is culled, leaving a one-row pixel cutoff. Drop a normal two-row pane at the free cell (1,0). Reserving its cell would push the wide pane to row 2 and leave the first two rows free of its floor, so the incoming pane fits and the wide pane stays culled. cellAt rejects against the old one-row cutoff before it runs that trial.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current pixel cutoff treated as a hard row limit
- confidence: sure

## A track seam can grow a row out of view beside a gap-only collapsed pane
- where: src/layout/grid/seams.ts:89 (seamAt)
- scenario: In a one-column grid with a 100px viewport, gap: 10, overflowMode: 'unplaced', and row tracks [20, 20, 40], let a collapsed pane span the first two rows at extent 10 and put an open pane in the third row. The collapsed rows have zero pixel sizes but retain the gaps, so the open row starts at y=20 and can fit at most 80px. The seam budget treats both zero-sized rows as shut and advertises 100px. Dragging to that limit makes the open pane disappear.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: gap budget ignores the rendered shut mask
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

<!-- done: 7 findings, files read: 8 -->
