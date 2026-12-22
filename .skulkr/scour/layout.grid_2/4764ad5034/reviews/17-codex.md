## Split row seams lose the frozen-column inset
- where: src/layout/grid/sticky.ts:91 (stickCells)
- scenario: Use a scrollable tracked grid with a frozen first column and a Warp pass that splits horizontal row seams into column bands, such as swell on x. Scroll horizontally. The first column stays pinned, but its row-resize band scrolls away because the band inherits only whole-seam stickiness and looks up its column index in the sticky-row map. In a grid with sticky rows, that lookup can instead give a band the vertical inset of an unrelated row. Each column band should follow its own column on x and retain the row seam's own y inset.
- evidence: read
- severity: medium
- size: function
- cause: seam bands always use row-indexed vertical insets
- confidence: sure

## End-aligned overflowing tracks advertise a size range but dispatch a position range
- where: src/layout/grid/seams.ts:226 (trackSeams)
- scenario: Use a 150px-wide scroll grid with two 100px pixel columns and justify end. The seam after the first column advertises a minimum of 8 and a current value of 100. On Home, dispatch interprets the resulting delta as a seam-position change. Shrinking the first column to 50px puts the seam at x=50, and every smaller width is end-aligned with the seam still at x=50. The search can stop at 50px and the next render switches the seam to position units and to resizing the next track. The bounds should describe the same position and reachable endpoints that keyboard dispatch uses during overflow.
- evidence: read
- severity: low
- size: function
- cause: mismatched position-unit predicates in affordance and dispatch
- confidence: sure

## A share seam can resize a locked spanning pane between equal-width endpoints
- where: src/layout/grid/seams.ts:215 (trackSeams)
- scenario: Put a resize-locked pane across both share columns in a 50px-wide scroll grid with gap -50, shares 3:7, and a 30px minimum width. The seam can trade the column widths from 30/70 to 70/30. The pane's bounding box is 70px wide at both ends, so the seam leaves the pane out of affects and the host permits the drag. At the midpoint the two 50px tracks coincide and the pane becomes only 50px wide. A seam that can change the locked pane's width anywhere along its travel must include it in affects.
- evidence: read
- severity: low
- size: function
- cause: resize permissions inferred only from endpoint extents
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
