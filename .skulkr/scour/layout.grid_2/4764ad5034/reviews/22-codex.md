## Center-aligned fixed rows snap at the wrong pointer position
- where: src/layout/grid/layout.ts:138 (layoutGrid)
- scenario: Set cols: 1, cell.h: 100, align: 'center', resizable: true, and draw two flowing panes in a 400px-high container. The first pane's handle starts at y=200. Growing it to two rows moves that edge to y=250 because the block recenters. At y=235 the two-row edge is closer, but pointerStep is 100 and dispatchGrid keeps the pane at one row until the pointer passes y=250. The equivalent column handle uses the projected edges and snaps at the midpoint.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: function
- cause: fixed row stride used for aligned edge motion
- confidence: sure

## Fit-oriented grids stop offering spans while wider spans still fit
- where: src/layout/grid/resize.ts:95 (spanLimits)
- scenario: In a 1000×100 grid with orientation: 'fit', resizable: true, and three flowing unit panes, the initial layout uses three columns. The first pane's horizontal handle advertises a maximum of three cells. Giving the pane a span of four directly produces a six-column single row, with all three panes visible and the requested four-cell span intact. The handle cannot reach that layout because the candidate search stops at the current column count or item count, whichever is larger.
- evidence: read
- severity: medium
- size: function
- cause: fitted column search capped by pane count
- confidence: sure

## Equal fractional row heights can block a resize-locked pane from reflowing
- where: src/layout/grid/resize.ts:74 (spanLimits)
- scenario: Use two columns, tracks.rows: [30.1, 30.1, 30.1], and resizable: true. Put two flowing unit panes in row 0, lock the second pane's resize, and reserve all of row 1 with an explicit two-column pane. Growing the first pane from one to two columns should move the locked pane to row 2 with the same size. The first row's measured height is 30.1, while subtracting the positioned edges of row 2 yields 30.10000000000001. The exact comparison treats this as a resize and hides the first pane's horizontal handle.
- evidence: read
- severity: low
- size: line
- cause: exact equality of positioned fractional extents
- confidence: sure

## Overlap can leave a visible column span handle that never responds to dragging
- where: src/layout/grid/layout.ts:108 (layoutGrid)
- scenario: Use cols: 4, cell.w: 20, gap: -30, and resizable: true with one pane spanning two columns, as in resize.test.ts. The second column starts 10px to the left of the first. Growing or shrinking changes the pane's left edge, while every span has right edge x=20. The handle sits at that shared right edge, and dispatchGrid keeps the current span at every pointer position because every candidate has the same distance. A small rightward nudge should still do nothing, as the existing test expects, but the drawn handle needs a pointer path that can perform the resize available by keyboard.
- evidence: read
- severity: low
- fix: src/layout/grid/resize.ts
- size: function
- cause: handle anchored to an invariant edge
- confidence: sure

## Negative gaps make sparse row culling remeasure every offscreen prefix
- where: src/layout/grid/geometry.ts:217 (fitRows)
- scenario: Use the sparse collapsed grid covered by overflow.test.ts, with a 24px collapsed rail, another pane at row 10000, cell.h: 24, a 240px viewport, and overflowMode: 'unplaced'. Add gap: -4 for a small overlap. Each row still advances by 20px, but the negative-gap path tries almost ten thousand prefixes. Each attempt builds and measures held row tracks across the entire prefix, so a layout with two panes walks roughly fifty million row slots in each of several passes instead of quickly finding the visible prefix.
- evidence: read
- severity: medium
- size: function
- cause: linear prefix search with linear track rebuild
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
