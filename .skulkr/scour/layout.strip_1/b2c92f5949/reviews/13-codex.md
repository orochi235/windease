## A full end-aligned scroll strip advertises leftward travel that leaves the seam fixed
- where: src/layout/strip/drag/admission.ts:165 (redistributeResize)
- scenario: In a 200px row with two fixed 100px panes, `justify: 'end'` and `overflowMode: 'scroll'`, the seam advertises a minimum 100px to its left. Drag it left 20px. The scroll branch writes 80px to the first pane and preserves the second at 100px. End alignment adds 20px before the first pane, so the seam stays at 100px. The leftward gesture should transfer the 20px to the following pane, as the advertised range assumes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll pinning bypasses end-aligned redistribution
- confidence: sure

## A stepped end-aligned seam jumps away from a nearby pointer
- where: src/layout/strip/drag/dispatch.ts:94 (dispatchStrip)
- scenario: In a 104px end-aligned strip with fixed widths 50px and 54px and `step: 10`, the rounding remainder preserves the second pane's rendered 54px width. Move the seam 1px right. The trailing branch rounds the second pane's requested 53px to 50px and jumps the seam 4px right. Keeping its current position is closer to the pointer, and the neighbor and overlap drag paths already compare a rounded candidate with staying put.
- evidence: read
- severity: low
- fix:
- size: function
- cause: trailing snap omits the current seam position
- confidence: sure

## Resizing adjacent share panes can unnecessarily turn them into fixed-pixel panes
- where: src/layout/strip/drag/stored.ts:91 (toStored)
- scenario: Start with four panes that each store share 1 in a 350px neighbor strip. Cap the third at 50px, so the row renders 100/100/50/100. Drag the first seam right by 20px. Shares 1.2 and 0.8 would render the requested 120/80/50/100 with the other shares untouched. The repair counts the capped third pane's full weight and produces shares 1.6 and about 1.067 instead. Both miss their targets, so the fallback stores 120px and 80px. Growing the container then leaves those panes fixed even though the documented share behavior would keep them proportional.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: normalization repair treats capped peers as uncapped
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
