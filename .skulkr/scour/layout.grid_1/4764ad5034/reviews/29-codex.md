## A rejected explicit reservation can block a valid cell drop
- where: src/layout/grid/admission.ts:86 (fitsReservation)
- scenario: In a three-column grid, A reserves columns 0–1 of the first row. B requests columns 1–2 of that row and is unplaced because A wins. Dropping a unit pane in column 2 passes the geometry probe, but admission rejects it against B's requested span. The pane fits and A keeps its reservation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collision checks include reservations that never landed
- confidence: sure

## A unit insert can evict a placed span while staying within the area budget
- where: src/layout/grid/admission.ts:144 (fitsCapacity)
- scenario: In a grid with cols: 3 and maxRows: 2, reserve column 2 with a two-row explicit wall. An existing flowing 2×2 pane fills columns 0–1. Insert an ordinary unit before the 2×2 pane. The unit takes column 0 of the first row and blocks the pane's only opening. Admission accepts because the unit has no span and the requested area is six, so the resident vanishes from the bounded grid.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: area shortcut ignores fragmentation caused by the incoming unit
- confidence: sure

## Compact admission can accept a unit insert that hides a placed span
- where: src/layout/grid/admission.ts:49 (fitsCompactArrival)
- scenario: In a compact grid with cols: 3 and maxRows: 2, a two-row explicit wall at column 2 leaves a 2×2 opening occupied by a flowing pane. Insert a unit before that pane. Compact admission counts four cells after the wall and accepts the unit immediately. Packing places the unit inside the only opening for the 2×2 resident and drops that resident.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compact shortcut checks free area before the arrival without checking later residents
- confidence: sure

## A bounded reorder can accept a dragged span that the preview cannot place
- where: src/layout/grid/admission.ts:137 (fitsCapacity)
- scenario: In a grid with cols: 3 and maxRows: 2, reserve (2, 0) explicitly and flow a 2×2 pane followed by a unit. Both fit. Drag the 2×2 pane after the unit. The unit goes to (0, 0) and blocks the only 2×2 opening. Admission returns true on area alone, but grid preview finds no placement for the dragged pane and refuses the preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder treats area sufficiency as proof the source can be placed
- confidence: sure

## An out-of-bounds cell forces a fit-oriented grid to its maximum width
- where: src/layout/grid/dims.ts:202 (fittedCols)
- scenario: Switch a square fit-oriented grid with a single flowing pane and an explicit pane at column 9 to maxCols: 3. The explicit pane is unplaced, but its reach makes the fit search start and end at three columns. The flowing pane remains one-third of the container width even though a one-column grid places the same children and gives it the largest square cell.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an ineligible explicit cell sets the first column candidate
- confidence: sure

## Compact admission accepts an out-of-bounds explicit column with no row cap
- where: src/layout/grid/admission.ts:127 (fitsCapacity)
- scenario: Ask gridStrategy.canAccept about an arriving pane reserved at column 2 in a compact grid with cols: 2 and no row cap. Admission returns true without checking the column because only one bound is set. The same grid layout puts the pane in unplaced because gravity only changes its row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dimension shortcut skips an independently enforceable column bound
- confidence: sure

## Compact fit scores flowing panes that the count cap hides
- where: src/layout/grid/dims.ts:275 (resolveDims)
- scenario: In a square grid with orientation: 'fit', compact: 'up', and maxItems: 4, put four flowing panes first in child order and four reservations in column 0 at rows 0–3 after them. The fit score uses the four flowing panes and chooses two columns. Compact layout gives all four slots to the explicit panes, so the resulting stack occupies only half the width. One column places the same four panes with the same best shorter side and is the documented tie-break.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit chooses its sample by count order while compact packing admits explicit cells first
- confidence: sure

## Compact admission can count free cells already covered by a feasible span
- where: src/layout/grid/admission.ts:51 (fitsCompactArrival)
- scenario: In a compact grid with cols: 3 and maxRows: 3, reserve column 2 with a full-height wall. In flow order put a three-column pane, a 2×3 pane, then the incoming unit. The three-column pane cannot land and the 2×3 pane fills the entire opening. The estimate charges three cells to the impossible pane, skips the feasible 2×3 pane because the estimated remainder is only three, and accepts the unit even though packing leaves it unplaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: speculative charges can make the estimate skip a later span that really fits
- confidence: sure

## Files read

src/layout/grid/admission.ts
src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts

<!-- done: 8 findings, files read: 5 -->
