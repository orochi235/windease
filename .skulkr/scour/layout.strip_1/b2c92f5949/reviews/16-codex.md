## End-aligned overlap strips stop a single left drag at the full-row boundary
- where: src/layout/strip/drag/dispatch.ts:100 (dispatchStrip)
- scenario: In a 300px end-aligned overlap strip with two fixed 100px panes, the seam starts at x=200. A single 150px leftward drag grows the following pane to 200px and stops at x=100. A second 50px leftward drag can then trade widths to reach x=50. The first drag should cross the same boundary and reach x=50 in one gesture update. Home also advertises x=100 as the minimum from the initial layout despite the remaining travel.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/admission.ts
- size: function
- cause: overlap mode skips the shared end-aligned boundary crossing even while no panes overlap
- confidence: sure

## A stepped overlap seam resizes its panes even when it cannot move
- where: src/layout/strip/drag/travel.ts:129 (overlapResizeTarget)
- scenario: In a 230px overlap strip with neighbor resize, 10px steps, default peek and fixed widths 100/185/40, set the second and third panes' minimums to 185px and 25px. The second seam stays at x=230 as the second pane grows from 185px to 200px. A right drag still changes the widths to 100/190/35 because the width search returns the current extent, then snapping rounds it to 190px and accepts equal seam-position error. A drag against the reported stop should leave the panes untouched.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: step selection accepts a width that moves no closer than the current seam
- confidence: sure

## End-aligned admission searches distance steps instead of pane-width steps
- where: src/layout/strip/drag/admission.ts:201 (endLeftResize)
- scenario: In a 304px end-aligned unplaced strip with 10px steps and ordered pixel widths 104/245/200, the middle pane is withheld. The first pane renders at 104px and can shrink to the legal 60px step before the 245px pane fits ahead of the last pane. A long left drag hits admission and stops after 40px at a first width of 64px. Home's advertised 40px delta instead snaps to 44px and lands at 60px with the same admitted panes. Drag and Home should agree on the last reachable step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: admission bisects step multiples of travel even when the rendered pane starts off-step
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
