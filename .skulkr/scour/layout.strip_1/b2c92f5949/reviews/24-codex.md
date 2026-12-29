## Fixed off-step siblings can stop a stepped seam a full step early
- where: src/layout/strip/bounds.ts:36 (reachAfter)
- scenario: In a 400px strip with step 10 and four stored widths of 100, 105, 105, and 90, give the two middle panes min and max widths of 105. Both render at 105 because their intervals contain no whole step. Growing the first pane should reach 190 by shrinking the last pane to zero. The bounds calculation instead counts the middle panes as needing 215px together, yielding a cap of 185 that snaps down to 180. Further drags and End cannot reach 190.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pools rounding remainders from panes whose limits preclude rounding
- confidence: sure

## A capped leading fill pane cannot be shrunk by dragging its seam
- where: src/layout/strip/drag/admission.ts:272 (redistributeResize)
- scenario: Make a 400px start-aligned strip with a leading placement.fill pane capped at 200px and a trailing fixed 100px pane with no cap. The panes render at 200px and 100px with 100px slack. Drag the seam 20px left. Growing the trailing pane to 220px would take up the slack, shrink the fill pane to 180px, and preserve its fill behavior. The roomy-row branch never redistributes on a shrink, so the only planned write targets the fill pane and is discarded. The seam also advertises no leftward travel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: roomy-row redistribution assumes the dragged pane accepts a direct size write
- confidence: sure

## A neighbor seam changes an unrelated fill pane and travels only half the drag
- where: src/layout/strip/drag/admission.ts:107 (neighborResize)
- scenario: In a 500px neighbor-mode strip, place a 100px fixed pane B between two panes A and C marked placement.fill. The widths are 200px, 100px, and 200px. Drag the seam between A and B 20px right. The proposal targets A at 220px and B at 80px, but A cannot store its target and pinRest skips C. The row renders at 210px, 80px, and 210px, moving the seam 10px and resizing C. Neighbor mode should refuse a trade it cannot make while holding panes outside the pair.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts
- size: function
- cause: neighbor proposals assume fill panes outside the pair can hold their rendered sizes
- confidence: sure

## Overlap and scroll modes disable resizing from the seam after a fill pane
- where: src/layout/strip/drag/dispatch.ts:152 (proposeStrip)
- scenario: In a 300px start-aligned strip with a leading placement.fill pane and a 100px fixed follower, the panes render at 200px and 100px. Drag the seam left 20px. Growing the follower to 120px would move the seam by 20px and preserve fill on the leader. With overlap the dispatch branch plans a width only for the leading pane. With scroll the early branch in redistributeResize does the same. placementWrites discards that width in both cases, leaving the seam immovable.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts
- size: function
- cause: overflow-specific proposals assume the leading pane stores its own extent
- confidence: sure

## An end-aligned seam cannot move right when its follower is a fill pane
- where: src/layout/strip/drag/admission.ts:148 (trailingResize)
- scenario: In a 200px end-aligned strip, put a 100px fixed pane before a placement.fill pane. Both start at 100px. Dragging the seam 20px right should grow the fixed pane to 120px and let the fill pane take the remaining 80px. The trailing resize path plans a write only to the fill pane, which is discarded. Leftward travel works, but a rightward drag or End cannot widen the fixed pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: trailing resize has no way to resize a fill follower indirectly
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 5 findings, files read: 7 -->
