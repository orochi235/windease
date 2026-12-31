## A roomy end-aligned overlap seam stops one drag early at a full row
- where: src/layout/strip/drag/dispatch.ts:100 (dispatchStrip)
- scenario: Put two 100px panes in a 300px strip with justify 'end' and overflowMode 'overlap'. A 150px leftward drag on the seam starts at x=200 and should reach x=50 without overlapping either pane. The deployed branch only grows the following pane to 200px, stopping at x=100. The same 150px in two events of 100px and 50px reaches x=50 because the second event starts from a full row and trades pane widths.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/admission.ts
- size: function
- cause: overlap mode skips the slack-to-width-trade path even when panes are disjoint
- confidence: sure

## A stepped end seam advertises travel the recipient panes cannot absorb
- where: src/layout/strip/drag/admission.ts:157 (endLeftResize)
- scenario: Use a 300px end-justified strip with step 10 and three fixed 100px panes. Give the second and third panes maxSize.w of 105. The first seam advertises x=90 as its minimum. Home proposes widths of 90, 105, and 105, but layout snaps the last two to 100 and gives the 10px remainder back to the first pane because it can absorb it alone. The seam stays at x=100 and continues to advertise x=90. Bounds should reflect the actual stepped travel of the generated writes.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/step.ts
- size: function
- cause: continuous recipient capacity used for stepped travel
- confidence: sure

## An end-aligned seam cancels its own pointer drag when the row gains slack
- where: src/layout/strip/drag/dispatch.ts:106 (dispatchStrip)
- scenario: Start a pointer drag on an end-aligned 300px strip with two fixed 150px panes. The full-row seam starts with both panes as its resize participants. Moving 10px right shrinks the following pane to 140px and creates 10px of slack. The same seam now lists only the following pane. AffordanceHandle sees the participant list change, releases capture, and ends the gesture, so the next pointer movement cannot continue resizing. The same unchanged pair should support a continuous drag through the transition between full and roomy layouts.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts
- size: function
- cause: end resize changes gesture identity when the sizing path changes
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
