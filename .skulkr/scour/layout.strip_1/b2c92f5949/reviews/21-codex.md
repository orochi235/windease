## Fixed off-step panes consume extra room in the resize ceiling
- where: src/layout/strip/bounds.ts:36 (reachAfter)
- scenario: In a 250px strip with step 10, use pixel widths 100, 45, 55 and 50, with min and max fixed at 45 and 55 for the middle panes. Drag the first seam right. The combined downstream floor is computed as 105px and the leading pane stops at 140px. Both fixed panes can retain their existing widths while the last gives up 50px, so the first pane should reach 150px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one remainder allowance applied to panes that cannot snap
- confidence: sure

## Full end-aligned rows use different resize rules in the README and in dispatch
- where: src/layout/strip/drag/dispatch.ts:139 (proposeStrip)
- scenario: In a full 300px end-aligned strip with three 100px pixel panes, give the middle pane a 100px minimum and the last a 50px minimum. Drag the first seam 20px right. The trailing branch clamps at the middle pane's floor, although the README says a full row resizes the leading pane and the panes after it absorb the change. The regression test in src/layout/strip.justify-drag.test.ts explicitly expects the single-neighbor path for rightward travel, so the README needs to describe its directional limit.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: full-row documentation omits the rightward case
- confidence: sure

## A leading fill pane freezes its seam in scroll and overlap strips
- where: src/layout/strip/drag/admission.ts:263 (redistributeResize)
- scenario: In a 300px scroll strip, put a fill pane first and a 100px pixel pane second. The seam is at 200px. Drag it left by 20px. The scroll path proposes only a new size for the fill pane, which the storage code discards, and its sibling already renders at its stored size. The seam has no travel in either direction. The documented fill behavior should resize the other pane to 120px and leave the fill pane at 180px. A fitting overlap strip has the same failure through its separate single-pane proposal path.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: single-pane resize paths cannot write the fill pane
- confidence: sure

## An end-aligned seam cannot grow the pixel pane beside a trailing fill pane
- where: src/layout/strip/drag/dispatch.ts:138 (proposeStrip)
- scenario: In a 300px end-aligned strip, put a 100px pixel pane before a fill pane. Dragging left shrinks the pixel pane and the fill pane takes the remainder. Dragging right from the starting layout asks only for a smaller fill pane, so the storage code drops the proposal and the seam reports that it is already at its maximum. The pixel pane can grow to 120px and naturally leave 180px for the fill pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts
- size: function
- cause: trailing-only resize targets a pane whose width cannot be stored
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 4 findings, files read: 7 -->
