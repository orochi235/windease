## Fitted grids can advertise a smaller column span than they can place
- where: src/layout/grid/resize.ts:92 (spanLimits.max)
- scenario: Lay out two ordinary panes in a 400×100 container with `orientation: 'fit'` and `resizable: true`. The initial grid is two columns. A trial that sets the first pane's column span to 3 produces four columns in one row and keeps both panes placed. The seam only searches up to span 2 and advertises it as the maximum, so pressing End from the initial layout stops short of a larger valid span.
- evidence: read
- severity: medium
- size: function
- cause: fitted span search capped at the current column count or item count
- confidence: sure

## Centered fixed-height row handles snap using the wrong pixel distance
- where: src/layout/grid/layout.ts:138 (layoutGrid)
- scenario: Put one two-row pane in a 200px-high resizable grid with `cols: 1, cell: { h: 40 }, align: 'center'`. Its bottom edge is at 140px and the one-row candidate's edge is at 120px. Drag the handle from 140px to 125px. The emitted 40px pointer step makes dispatch keep two rows until the pointer passes 120px, although the one-row edge is already nearer at 125px. The pointer step should account for the alignment or let dispatch use the candidate edges.
- evidence: read
- severity: medium
- size: function
- cause: fixed-row snap assumes alignment leaves the axis origin unchanged
- confidence: sure

## Overlapping fixed rows can make pixel fitting scan a quadratic number of gaps
- where: src/layout/grid/geometry.ts:215 (gridGeometry.fitRows)
- scenario: Use a fixed-height grid with `cell: { h: 40 }, gap: -5, overflowMode: 'unplaced'` and an explicitly positioned pane far down a scrollable dashboard, or retain a large number of rows using `fill: false` and `maxRows`. When the viewport is shortened, the uniform row extent is monotone in the prefix length, yet fitting measures every longer prefix down to the cut. Each of those measurements calls `alignment`, which scans every gap even with default alignment and no held tracks. A 5,000-row grid shortened to one row visits roughly 12.5 million gaps for one layout.
- evidence: read
- severity: low
- size: function
- cause: unconditional overlap prefix scan combined with eager gap counting
- confidence: sure

## An index preview reports success without moving an existing pane
- where: src/layout/grid/drop.ts:27 (projectGridDrop)
- scenario: Call the public `gridStrategy.layout` directly with two flowing panes in order A, B, `cols: 2`, and `preview: { insertId: 'A', insertIndex: 1, reorder: true, cursor: { x: 150, y: 25 } }`. The preview reports `isPreview: true` and draws A, B because A was already in the items array. The layout contract calls for B, A at that index. Wrapper calls that hand down an already spliced row need to preserve that row's order.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/layout/grid/strategy.ts
- size: design
- cause: direct and pre-spliced callers share an implicit order convention
- confidence: sure

## Fixed-height grids can hide the row resize handle despite having room
- where: src/layout/grid/resize.ts:98 (spanLimits.max)
- scenario: A 200px-high grid with one pane and `cols: 1, cell: { h: 40 }, overflowMode: 'unplaced', resizable: true` draws one 40px row and no row handle. Setting `span.rows: 2` directly draws an 80px pane, and all five 40px rows would fit. Even though geometry computes a five-row pixel limit, the resize calculation caps the search at the current drawn row count or the item count, both one.
- evidence: read
- severity: medium
- size: function
- cause: item-count ceiling ignores unused fixed-height row capacity
- confidence: sure

## Files read

src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts
src/layout/grid/reach.ts
src/layout/grid/resize.ts
src/layout/grid/room.ts

<!-- done: 5 findings, files read: 7 -->
