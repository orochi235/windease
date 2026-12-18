## An end-aligned overlap drag stops at the first full-row boundary when starting with slack
- where: src/layout/strip/drag/dispatch.ts:100 (dispatchStrip)
- scenario: In a 250px end-aligned overlap strip with two 100px pixel panes, the seam starts at x=150. Drag left 80px in one move. The trailing path grows the second pane to 150px and stops at x=100. A further dispatch from the full row can trade widths to reach x=70. The original move should reach the same point.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts, src/layout/strip/layout.ts
- size: function
- cause: overlap bypasses the slack-to-trade path
- confidence: sure

## An end-aligned pointer drag is canceled when it fills the row
- where: src/layout/strip/drag/admission.ts:163 (endLeftResize)
- scenario: In a 250px end-aligned strip with unlocked 100px panes A and B, press the seam at x=150 and drag to x=100. The resize fills the row by growing B. Its affordance changes from affecting B to affecting A and B. AffordanceHandle cancels the current press when that list changes, so the next pointermove cannot trade widths even though endLeftResize supports dragging across the boundary. Dragging past the same point in one event can apply that trade before the press is canceled.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/react/AffordanceHandle.tsx
- size: design
- cause: the gesture's participant identity changes with the resize phase
- confidence: sure

## Stepped redistribution can reject an attainable resize in unplaced mode
- where: src/layout/strip/drag/admission.ts:239 (redistributeResize)
- scenario: Use a 200px strip with step 10 and overflowMode 'unplaced'. Give A and B preferred widths of 104px and 96px. Both render at 100px. Drag the seam right by 10px. The sizing simulation with only A's write temporarily squeezes and rounds both panes to 110px and 90px, so it skips redistributing and proposes only A=110px. Admission then uses B's 96px preference, sees 206px and refuses the drag. Storing both 110px and 90px would keep both panes admitted at the requested seam position.
- evidence: read
- severity: medium
- size: function
- cause: redistribution checks rounded extents before checking intrinsic admission
- confidence: sure

## Resizing a share next to an implicit share can make the resized pane permanently pixel-sized
- where: src/layout/strip/drag/stored.ts:119 (toStored)
- scenario: In a 300px fill strip with neighbor resizing, give A and B a share of 1 each and leave C automatic. All three render at 100px. Drag A's seam right by 100px. With B written as 0px, A's initial share of two thirds makes C take the same mean weight. The repair excludes C because it has no authored share and writes A as 200px instead. On widening the strip to 600px A stays 200px. The same drag can preserve proportions by writing A and C as shares in a 2:1 ratio.
- evidence: read
- severity: medium
- size: function
- cause: pixel fallback runs before an implicit share can be recorded
- confidence: sure

## Home can advertise a stepped end-aligned resize that leaves the seam in place
- where: src/layout/strip/drag/admission.ts:201 (endLeftResize)
- scenario: Use a full end-aligned 300px row with three 100px pixel panes, step 10, and a 105px maximum on each of the last two panes. The first seam advertises 10px of leftward travel. Home proposes widths of 90px, 105px, and 105px. Stepping rounds both followers to 100px and gives the entire 10px remainder back to the first pane, so the seam stays at x=100. Its bound should reflect the rendered endpoint.
- evidence: read
- severity: medium
- fix: src/layout/strip/step.ts, src/layout/strip/layout.ts
- size: function
- cause: the travel limit counts raw capacity before final step rounding
- confidence: sure

## A left drag can erase a stepped overlap pane without moving its seam
- where: src/layout/strip/drag/travel.ts:134 (overlapResizeTarget)
- scenario: Use a 150px overlap strip with step 10 and pixel requests of 20px, 50px, 4px, and 100px. The third pane keeps its 4px remainder. Its trailing seam sits at x=50 whether that pane is 4px or 0px wide. Drag it 1px left. The inverse returns the unchanged extent because the seam has no leftward travel, but snapping picks 0px over 10px and commits the change because its positional error ties the unchanged extent. The pane should keep its width.
- evidence: read
- severity: low
- size: line
- cause: equal positional error favors a write over the unchanged width
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 6 findings, files read: 7 -->
