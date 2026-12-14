## A resize that first creates overlap shrinks an untouched pane
- where: src/layout/strip/drag/dispatch.ts:217 (dispatchStrip)
- scenario: In a 250px overlap strip, start with two 100px fixed panes and give the first a 300px max. Drag its seam 80px right. Dispatch takes the last 30px from the second pane, yielding widths 180 and 70. Keeping the second pane at 100px and overlapping by 30px would move the seam the same distance while honoring overlap mode's full extents.
- evidence: read
- severity: medium
- size: function
- cause: growth path applies squeeze redistribution before overlap begins
- confidence: sure

## Overlap seam bounds miscount keyboard travel and overshoot
- where: src/layout/strip/layout.ts:85 (layoutStrip)
- scenario: Set three 100px panes in a 200px overlap strip with neighbor resizing and the default 24px peek. The second seam starts at x=150. Shrinking the middle pane to zero moves the seam to x=24 because the gap before it changes. The bounds report only 100px of travel, so Home sends -100px and stops at x=50, while a single -125px drag can arm a 24px bury before the seam has hit the floor.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: bounds use pane width while interaction uses seam travel
- confidence: sure

## Neighbor resize bounds advertise space that the strip refuses to reach
- where: src/layout/strip/layout.ts:85 (layoutStrip)
- scenario: In a 300px unplaced strip with neighbor resizing and step 10, give A share 1 and preferred width 150, B a stored width of 150, and C a stored width of 30. A and B render at 150 each and C is withheld. The seam advertises a maximum of 300, but End stops at 170. At width 180 or above, B's stored width falls to 120 or less, so admission counts A at its preferred 150 and would admit C. Dispatch rejects those sizes to preserve the visible panes, while layout still advertises the unconstrained endpoint.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: admission clamp is applied only at dispatch
- confidence: sure

## An off-grid fixed size takes the rounding remainder from a fill pane
- where: src/layout/strip/step.ts:87 (stepped)
- scenario: Lay out a 156px strip with step 10, a first pane stored at 104px and a second pane with no size. The raw widths 104 and 52 round to 100 and 50. The remainder of 6 goes back into the first pane, yielding 106 and 50, although the configuration promises to put it into the last pane without a pixel size, yielding 100 and 56.
- evidence: read
- severity: low
- size: function
- cause: off-step stored sizes take priority over automatic panes
- confidence: sure

## A capped sibling can turn a proportional neighbor resize into fixed pixels
- where: src/layout/strip/drag/stored.ts:92 (toStored)
- scenario: In a 400px strip, give A, B, C and D share 1, cap C at 70px, and drag the A/B neighbor seam 20px right. The desired widths are 130, 90, 70 and 110. Share repair treats C's capped 70px as though it were participating in the same normalization as D's 110px, so both written shares miss their targets and fall back to pixels. A and B then stay at 130px and 90px when the container grows. Weights of 130/110 and 90/110 alongside the original C and D weights would land the same drag and preserve proportional resizing.
- evidence: read
- severity: medium
- size: function
- cause: normalization repair counts capped and uncapped shares together
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts
src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 5 findings, files read: 14 -->
