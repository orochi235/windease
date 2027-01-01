## Stepped end-aligned seams undercount space available across capped panes
- where: src/layout/strip/bounds.ts:41 (reachAfter)
- scenario: In a 200px end-aligned strip with step 10 and stored widths 100, 50, 50, give both trailing panes a max width of 56. The first seam cannot move left: reachAfter budgets only 6px of growth and the leading pane's next step requires 10px. A 90px leading pane and trailing widths of 54px and 56px fit all the limits, and stepped layout can distribute rounding drift across both capped panes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single fractional recipient assumed at bounds
- confidence: sure

## A controlled resize-locked sibling can block a neighbor seam it does not touch
- where: src/layout/strip/drag/stored.ts:303 (pinRest)
- scenario: Render a 600px neighbor strip with three panes storing 240px each. All three squeeze to 200px. Give the third pane lock.resize and register its documented onPlacementChange control. Dragging the first seam 10px proposes 210px and 190px for its neighbors plus a 200px stored width to hold the third pane. The strategy's probes count that hold as valid, but applyPlacements aborts the batch on a controlled locked hold. The seam advertises travel and then stays put even though the requested transfer leaves the locked pane at 200px.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: hold proposals assume locked panes accept storage writes
- confidence: sure

## Neighbor drag grows a sized pane without taking width from its capped fill neighbor
- where: src/layout/strip/drag/admission.ts:107 (neighborResize)
- scenario: In a 300px neighbor strip with two panes, give the first a stored width of 100px and the second placement.fill with max width 100px. The row renders 100px, 100px with 100px of slack. A 20px rightward drag proposes widths of 120px and 80px, but storage drops the fill pane's write. It still gets 100px, and the seam reaches 120px by consuming slack. Neighbor mode promises a transfer within the pair that conserves its total. This transfer cannot be represented while the fill pane stays capped and there is slack.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts
- size: function
- cause: neighbor resize simulates a fill width it cannot store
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
