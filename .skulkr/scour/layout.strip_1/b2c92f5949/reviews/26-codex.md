## Scroll and overlap strips cannot drag the seam after a fill pane in redistribute mode
- where: src/layout/strip/drag/admission.ts:263 (redistributeResize)
- scenario: In a 1,000px horizontal strip with overflowMode scroll or overlap, place a main pane with placement.fill before a 200px fixed sidebar. The seam is at 800px. Drag it right by 60px. Both modes propose growing only the main pane, whose write is discarded by storedOf. The sidebar stays at 200px and the seam never moves. The sidebar can shrink to 140px and let the main pane fill 860px without introducing overflow or writing to the fill pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: direct resize branches bypass redistribution when the resized pane cannot store an extent
- confidence: sure

## Step-aware resize bounds count fixed off-step panes as if they could round
- where: src/layout/strip/bounds.ts:36 (reachAfter)
- scenario: In a 150px strip with step 10 and widths 100, 20, 15, 15, give the second pane a 10px minimum and the last two panes matching 15px minima and maxima. Drag the first seam right by 10px. The last two panes already sit at their only legal widths, but the floor calculation rounds both to 20px and gives back only one 5px remainder. It caps the first pane at 105px, which snaps down to 100px. Widths 110, 10, 15, 15 fit the row and obey the step and all limits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: off-step panes with no legal whole step enter the rounding calculation
- confidence: sure

## An end-aligned seam cannot shrink the trailing fill pane
- where: src/layout/strip/drag/dispatch.ts:139 (proposeStrip)
- scenario: In a 300px default squeeze strip with justify end, put a fixed 100px pane before a pane with placement.fill. Drag the seam right by 20px. The trailing branch proposes only a 180px write to the fill pane, which storedOf drops, so the seam stays at 100px and reports that it is at its maximum. Growing the fixed pane to 120px lets the fill pane take the remaining 180px and puts the seam at the requested position.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts
- size: function
- cause: trailing anchor selects a pane whose extent cannot be stored
- confidence: sure

## Files read
src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 3 findings, files read: 7 -->
