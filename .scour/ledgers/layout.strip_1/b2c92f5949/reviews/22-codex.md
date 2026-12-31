## Redistribute seams can stall beside a fill pane
- where: src/layout/strip/drag/dispatch.ts:135 (proposeStrip)
- scenario: In a 300px strip with justify: 'end', put a 100px fixed pane before a fill pane. Drag the seam right by 20px. The trailing branch targets the fill pane, whose write is discarded, so the seam stays at 100px instead of growing the fixed pane to 120px. In scroll mode with default justification and the fill pane first, the analogous drag left also stalls because the scroll path writes only the fill pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts
- size: function
- cause: resize target chosen without considering fill
- confidence: sure

## A capped pane loses its stored width when a seam moves elsewhere in a squeezed fill row
- where: src/layout/strip/drag/stored.ts:76 (unsqueezed)
- scenario: In a 700px neighbor strip, use two 300px panes, a third with stored width 600px and max width 300px, and a fill pane with min width 100px. The first three render at 200px. Drag the first seam 30px right. The third pane's 200px rendered width is divided by its raw 600px request to infer the squeeze factor, even though the allocator first caps the request at 300px. The verification rejects that factor and the fallback pins the third pane at 200px. Widening the strip leaves that pane at 200px even though its documented stored width should have survived and the pane should render at 300px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts
- size: line
- cause: squeeze factor uses uncapped request
- confidence: sure

## A stepped seam stalls when two following panes can each yield part of a step
- where: src/layout/strip/bounds.ts:41 (reachAfter)
- scenario: In a 300px default redistribute strip with step 10, give three panes fixed widths of 100px and set the last two minima to 95px. Drag the first seam right by 10px. The ceiling only counts one pane's 5px below its rounded floor, so the first pane is capped at 105px and snaps back to 100px. The row allocator can actually render fixed requests of 110px, 95px, and 95px: it spreads the rounding adjustment between the last two panes without crossing either minimum.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts
- size: function
- cause: reach calculation assumes only one pane can absorb a fractional remainder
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
