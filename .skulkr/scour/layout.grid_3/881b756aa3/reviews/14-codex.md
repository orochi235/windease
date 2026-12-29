## Fit orientation lets a rejected span force narrow columns
- where: src/layout/grid/tiling.ts:67 (resolveTiling)
- scenario: In a 300×300 grid with orientation 'fit', put a unit pane at (0, 0) and a later pane with a 12-column span at the same cell. The later pane loses the reservation, but fittedCols already made its reach the minimum candidate width. The narrowing pass treats that result as a lower bound, so the sole visible pane is 25px wide. Sizing from the admitted pane gives one column and a 300px cell.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: fit width uses rejected explicit reservations
- confidence: sure

## A split seam band can stick at a different inset from its spanning pane
- where: src/layout/grid/sticky.ts:146 (stickCells)
- scenario: Use a two-row sticky heading pane over 20px and 100px row tracks with gap -30, plus a resizable column seam and a tilt pass that splits the seam into row bands. The rows begin at 0 and -10, so the heading starts at -10 and sticks at inset 0. The first row's band starts 10px below the heading's top, but gets sticky inset 0 as well. Once stuck, that band shifts 10px relative to the heading it crosses. It should use the heading's translation, as the unsplit seam already does along its resize axis.
- evidence: read
- severity: low
- size: function
- cause: cross-axis inset ignores the spanning owner's origin
- confidence: sure

## A narrow share pair can advertise a resize it cannot perform
- where: src/layout/grid/seams.ts:221 (seamAt)
- scenario: In a 15px-wide nested grid with no gap and two share columns weighted 4:11, the seam is at 4px. Its projected range reaches 7px, so it appears with a usable keyboard maximum. A write must leave at least 8px on either side, making the writable interval 8 through 7. Every drag or key command is discarded. The seam should be absent while neither track can be resized within the writable range.
- evidence: read
- severity: low
- size: function
- cause: affordance bounds use unwritable projected extents
- confidence: sure

## A flowed cell drop trials an insertion that the target's pin prevents
- where: src/layout/grid/strategy.ts:199 (gridStrategy.cellAt)
- scenario: In a one-column compact grid with drop.cell 'displace', pin its first flowed pane at index 0 and drag a unit pane from another parent onto it. The hit test trials the incoming pane before the pinned one and returns flowBefore for that cell. The commit turns this into an insert at index 0, but store pin routing retains the occupant at index 0 and places the arrival below it. The hit test should account for the held slot before offering to displace that occupant.
- evidence: read
- severity: low
- size: function
- cause: flowed displacement trial bypasses pin routing
- confidence: sure

## Files read

src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 4 findings, files read: 5 -->
