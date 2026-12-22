## Warp projects horizontal seams along the wrong sticky axis
- where: src/layout/grid/sticky.ts:90 (stickCells)
- scenario: In a warped scrolling grid with a frozen first row and column, inspect the horizontal resize seam below the frozen row. Each band runs over a column, but the code looks its index up in the sticky row map and spreads that row's y inset over the seam's own y inset. The first segment can jump to the heading's top on scroll while the rest stay at the seam. The segment over the frozen column also lacks its x inset. Every segment should follow the sticky row seam in y, and the frozen-column segment should follow its column in x.
- evidence: read
- severity: medium
- fix: src/layout/grid/sticky.ts
- size: function
- cause: band indexes always interpreted as rows
- confidence: sure

## A row seam can widen a resize-locked pane when a culled row returns
- where: src/layout/grid/seams.ts:216 (trackSeams)
- scenario: Use one column, a 100 × 120 viewport, `overflowMode: 'unplaced'`, and pixel row tracks [70, 40, 60]. Lock the second pane's resize and give the third pane a 200px minimum width. Initially the third pane is culled. Drag the first seam from 70px to 20px. The third pane returns and raises the common column floor from 100px to 200px, doubling the locked second pane's width. The seam lists only changes in row extent, so the host allows the gesture even though it resizes the locked pane.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts, src/layout/grid/seams.ts
- size: design
- cause: track projection tracks size changes along only one axis
- confidence: sure

## A span drag cannot return to its starting size after shrinking a tall pane
- where: src/layout/grid/resize.ts:90 (spanLimits)
- scenario: Start with one pane spanning five rows in an uncapped, resizable one-column grid with `cell.h: 40`. Press its bottom handle at 200px, drag up to 160px, then move back to 200px without releasing. The first move commits a four-row span. On the return move, the ceiling is recalculated from a hypothetical one-row layout and raised only to the live four-row span, so the handle cannot return to the five rows it had at press. The original span still fits and should be reachable in the same gesture.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts, src/layout/grid/layout.ts
- size: function
- cause: resize ceiling forgets the starting span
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

<!-- done: 3 findings, files read: 8 -->
