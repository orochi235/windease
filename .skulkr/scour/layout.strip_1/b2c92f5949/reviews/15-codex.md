## A full end-aligned scroll row advertises leftward travel its drag cannot produce
- where: src/layout/strip/drag/admission.ts:164 (redistributeResize)
- scenario: In a 300px horizontal scroll strip with `justify: 'end'` and two panes storing 150px each, the seam advertises leftward travel. Drag it left by 30px. Dispatch shrinks the first pane to 120px and holds the second at 150px. End alignment adds 30px before the first pane, so the seam remains at x=150. The second pane can absorb those 30px and should grow to 180px, moving the seam to x=120 as advertised.
- evidence: read
- severity: medium
- size: function
- cause: scroll shortcut skips trailing redistribution
- confidence: sure

## A justified seam stalls when a leading fill pane absorbs the shrink
- where: src/layout/strip/drag/admission.ts:187 (redistributeResize)
- scenario: In a 300px `justify: 'between'` strip, use a fill pane, a fixed 100px pane, and a fixed 100px pane capped at 100px. They start at 100px each. Drag the second seam 20px left. The nominal layout gives the leading fill pane the 20px released by the middle pane, and redistribution explicitly gives it the same 20px because the last pane is capped. The seam stays at x=200 as the first two widths become 120px and 80px. Keeping the first pane at 100px and sizing the second to 60px leaves two 20px gaps and moves the seam to x=180.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: leading redistribution consumes the slack needed for justified travel
- confidence: sure

## A neighbor drag converts proportional panes to pixels when another share is capped
- where: src/layout/strip/drag/stored.ts:92 (toStored)
- scenario: Start with four equal shares in a 400px strip and cap the third pane at 40px. The row renders at 120/120/40/120. Move the first neighbor seam right 20px. The initial weights for the edited panes are 0.35 and 0.25, which render at about 148px and 106px after the cap. The repair counts the capped third pane's full weight as available for normalization, misses again, then stores 140px and 100px as fixed sizes. Those panes lose their proportional response when the container widens. Shares of 7/24 and 5/24 alongside the original 1/4 shares give 140/100/40/120 without introducing pixel sizes.
- evidence: read
- severity: medium
- size: function
- cause: share repair treats capped weights as uncapped
- confidence: sure

## A tiny drag jumps off the current remainder in a stepped strip
- where: src/layout/strip/drag/dispatch.ts:132 (dispatchStrip)
- scenario: In a 104px start-aligned strip with `step: 10` and panes storing 54px and 50px, layout preserves 54px as the first pane's rounding remainder. Drag its seam 1px left. The ordinary redistribute path stores 50px, moving the seam 4px even though holding at 54px is closer to the pointer. The neighbor and overlap paths explicitly compare the snapped target with holding the current position.
- evidence: read
- severity: low
- size: line
- cause: ordinary redistribute snapping omits the current position
- confidence: sure

## A neighbor drag permanently pins a third pane that the config promises to leave alone
- where: src/layout/strip/drag/admission.ts:98 (neighborResize)
- scenario: In a 400px strip with `resizeMode: 'neighbor'`, three panes have only 100px preferred widths. Move the first seam right 20px. Writing 120px and 80px for the adjacent panes switches off preferred sizing for the row, and `pinRest` writes a 100px placement size for the third pane to preserve its immediate geometry. The third pane's placement owner gets a proposal and, once applied, changing its preferred width to 140px has no effect. The option promises that a neighbor drag writes just the adjacent panes.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: first pixel write changes the sizing source for untouched panes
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
