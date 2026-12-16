## Grid drag admission enumerates every cell of explicit spans on pointermove
- where: src/layout/grid/dims.ts:104 (requestedArea)
- scenario: Hover over a capped dashboard with a tile explicitly placed at (0,0) spanning 40 columns and 30 rows. One tile makes the admission check allocate and process 1,200 coordinate keys on each pointermove. Admission must do work bounded by the number of items.
- evidence: read
- severity: medium
- size: function
- cause: capacity approximation performs per-cell reservation
- confidence: sure

## Fit orientation scores cells in rows the packer cannot produce
- where: src/layout/grid/dims.ts:147 (fittedCols)
- scenario: In a 500×500 viewport, give five flowing panels a two-column span and set orientation to fit. Three columns score as if the panels fit in four rows, tying four columns, so the code picks three. Each row in a three-column grid can hold only one panel, leaving cells with a 100px short side. Four columns fit the panels in three rows and give a 125px short side.
- evidence: read
- severity: medium
- size: design
- cause: summed span area ignores row fragmentation when scoring candidates
- confidence: sure

## A zero-extent collapsed span can still occupy pixels with an overlapping gap
- where: src/layout/grid/axis.ts:166 (heldTracks)
- scenario: Set cols to 2 and gap to -20. A collapsed child spanning both columns, alone in those columns, requests extent 0. Each column is held at 10px and the second starts 10px before the first, yielding a 20px-wide collapsed rectangle; the held span should give back its full width.
- evidence: read
- severity: low
- size: function
- cause: collapse sizing subtracts a negative gap without accounting for reversed track starts
- confidence: sure

## Even alignment leaves unequal outer margins on overlapping tracks
- where: src/layout/grid/geometry.ts:60 (alignment)
- scenario: Use a 200px viewport, two occupied pixel columns sized 100px and 30px, gap -60 and justify evenly. The first track initially sets the right edge. Adding 33⅓px to each spacing slot makes the second track set the right edge instead, leaving margins of 33⅓px and 63⅓px. The evenly option promises equal outer margins.
- evidence: read
- severity: low
- size: function
- cause: spacing uses the rightmost edge before the tracks shift
- confidence: sure

## A compact grid refuses a drop beside a pane it already had to unplace
- where: src/layout/grid/dims.ts:226 (fitsCapacity)
- scenario: In a two-column compact grid capped at two rows, give two explicit panes column 0 and a two-row span each. The first fills column 0 and the second is already unplaced. Drag a one-cell pane into the empty column 1. Admission counts five cells and rejects the drop, even though layout can keep the first pane and place the arrival beside it without displacing anything on screen.
- evidence: read
- severity: medium
- size: design
- cause: compact capacity counts explicit spans already excluded by gravity
- confidence: sure

## Files read

src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts
src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts

<!-- done: 5 findings, files read: 8 -->
