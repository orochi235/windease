## A row seam can resize a locked pane when an intermediate row returns
- where: src/layout/grid/seams.ts:234 (trackSeams)
- scenario: Use a 200×120 viewport, two columns, row tracks [100, 40, 40] and overflowMode 'unplaced'. Put a resize-locked open pane at (0,0), a pane collapsed to 30px at (1,1), and an open pane at (1,2). Initially only the first row fits and the locked pane is 100px wide. Shrinking row 0 to 70px restores row 1 only, holding column 1 to 30px and widening the locked pane to 170px. At the seam's minimum both rows return and column 1 opens again, restoring the original width. The endpoint checks omit the locked pane from affects, so the seam permits the intermediate resize.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: design
- cause: endpoint sampling misses intermediate row prefixes
- confidence: sure

## A sticky span can move before scrolling begins
- where: src/layout/grid/sticky.ts:60 (stickCells)
- scenario: Use two 40px columns with gap -60 and a sticky-x pane spanning both. The track starts are 0 and -20, and grid layout gives the pane the union starting at -20. The sticky inset is 0 because it comes from the first indexed track. At visible.x = 0, shownRect moves the pane right by 20px immediately while its column seam still uses its own track-relative inset. The span should preserve its offset from the sticky track origin so the pane and seam move together.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: inset uses track start without the span's bounds offset
- confidence: sure

## Grid admission accepts an incoming cell that its preview cannot place
- where: src/layout/grid/strategy.ts:87 (gridStrategy.canAccept)
- scenario: In a grid with cols: 2 and maxRows: 1, supply a resident explicitly at (0,0) and an incoming unit pane also explicitly at (0,0). canAccept with the incoming ID returns true because the area check deduplicates the collision and the incoming item has no flowing span. The identical prospective row leaves the arrival unplaced in layout, and the non-landed preview rejects it. Admission should refuse an arrival whose reservation loses the collision.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts
- size: function
- cause: area estimate discards source reservation conflicts
- confidence: sure

## An explicit pane rejected by maxItems can shrink every visible cell in fit mode
- where: src/layout/grid/tiling.ts:38 (resolveTiling)
- scenario: Use orientation 'fit', maxItems: 1 and a 300×300 viewport, with the first child explicitly at (0,0) and the second at (5,0). Fit scores the admitted first child and selects one column. resolveTiling then expands that result to six columns using the excluded child's requested column, drops that child anyway, and renders the only visible cell at 50px wide. gridTiling also reports six columns. The excluded pane should have no effect on the fit score or final width.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: design
- cause: final explicit reach includes panes excluded during fit admission
- confidence: sure

## A track starting below the documented drag minimum can be resized to another subminimum size
- where: src/layout/grid/seams.ts:119 (seamAt)
- scenario: Start a tracked grid with cols tracks [0, 100], two panes and resizable enabled. A pointer drag of the first seam by 4px writes a 4px first track because its writable minimum is the old 0px width. The README promises an 8px drag stop. The zero-width declaration can remain the starting state, but a resize that changes it should produce a legal track size.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: existing undersize is treated as a continuous writable range
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 5 findings, files read: 6 -->
