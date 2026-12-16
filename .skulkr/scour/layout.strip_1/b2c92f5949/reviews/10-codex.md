## A full end-aligned scrolling strip shrinks the wrong pane for leftward seam travel
- where: src/layout/strip/drag/admission.ts:165 (redistributeResize)
- scenario: In a 200px strip with two 100px pixel panes, justify 'end', and overflowMode 'scroll', drag the seam left 20px. The full-end path asks to shrink the leading pane, and the scroll shortcut pins the following pane at 100px. The row then shifts right 20px to stay end-aligned, leaving the seam at x=100. The seam advertises leftward travel and should move to x=80 by trading extent with the following pane.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: scroll shortcut skips the full end-aligned size trade
- confidence: sure

## Resizing a shared row turns panes into fixed pixels when an unwritten share is capped
- where: src/layout/strip/drag/stored.ts:93 (toStored)
- scenario: Give four panes shares of 1, cap the last pane at 30px, and lay them out in a 330px neighbor-resize strip. The widths are 100, 100, 100, and 30. Move the first seam 10px right. The repair counts both untouched weights against 130px even though the capped pane takes only 30px. The repaired shares miss their targets and fall back to storing 110px and 90px. Shares of 1.1 and 0.9 would preserve the same widths and keep the two panes proportional when the viewport grows.
- evidence: read
- severity: medium
- size: function
- cause: normalization repair treats capped and uncapped peers as one weight pool
- confidence: sure

## An overlap seam can arm a destructive bury before the following pane reaches its floor
- where: src/layout/strip/bounds.ts:60 (seamPositionBounds)
- scenario: In a 230px neighbor-resize overlap strip with widths 100, 200, and 30, give the final pane a 25px minimum and set overshoot to 'destroy'. The second seam is at x=230 throughout the last pane's entire 30px-to-25px shrink range because the preceding gap absorbs the width change. Dispatch leaves the final pane at 30px because that range yields zero seam travel, while the published bounds mark the current seam at its maximum and nominate the final pane for burial. A rightward push past the threshold can destroy it before it has reached 25px.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: converting width bounds into seam coordinates loses which pane width reached the floor
- confidence: sure

## An end-aligned seam stops at the full-row transition during a single leftward drag
- where: src/layout/strip/drag/dispatch.ts:91 (dispatchStrip)
- scenario: In a 300px end-aligned strip with two 100px pixel panes, the seam starts at x=200. One 150px leftward drag stops at x=100 with widths 100 and 200 because the following pane can grow only through the initial slack. Splitting that same drag into 100px and 50px moves the seam to x=50 with widths 50 and 250. The seam should reach the same position for both event sequences.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/admission.ts, src/layout/strip/layout.ts
- size: function
- cause: a single dispatch only handles one side of the full-row transition
- confidence: sure

## A tiny drag jumps an off-step end-aligned seam farther than holding it would
- where: src/layout/strip/drag/dispatch.ts:96 (dispatchStrip)
- scenario: In a 300px end-aligned strip with step 10 and stored widths 100 and 104, the following pane keeps its 4px rounding remainder and the seam starts at x=196. A 1px drag right asks for 103px, which snaps to 100px and moves the seam to x=200. Holding at x=196 is closer to the requested x=197. The neighbor and overlap drag paths already compare their snapped targets with holding the current extent.
- evidence: read
- severity: low
- size: line
- cause: trailing branch accepts the rounded size without comparing it with the current extent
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
