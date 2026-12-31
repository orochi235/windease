## Dragging two squeezed panes overwrites a third pane's saved width when it is at its floor
- where: src/layout/strip/drag/stored.ts:83 (unsqueezed)
- scenario: In a 550px strip in neighbor mode, give A and B stored widths of 300px each, C a stored width of 150px and a 100px minimum, and a fourth pane `placement.fill: true` with a 100px minimum. The widths are 175/175/100/100. Drag the A/B seam 30px right. The nominal 205/145px requests would grow C, so `pinRest` adds a 100px hold for C. The scale lookup skips A and B because they moved and skips C because it is at its floor. The fallback writes C's hold permanently, so widening the viewport leaves it at 100px. Using A and B's existing squeeze scale of 175/300 gives the same 205/145/100/100 result with C's 150px request intact, as the README specifies for a seam between sized panes in a squeezed fill row.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: squeeze scale inferred only from untouched panes above their floors
- confidence: sure

## An end-aligned seam can collapse the next pane after reaching its travel limit
- where: src/layout/strip/drag/admission.ts:228 (trailingResize)
- scenario: Use two fixed 100px panes in a 200px strip with `justify: 'end'` and `gap: -80`. Their starts are 80 and 100, so the seam is at 180. Shrinking the second pane to 80px moves the seam to 200. At that point the first pane is the rightmost edge of the occupied row, so further shrinking cannot move the seam. Dragging right by 20px or pressing End takes the farthest proposal and stores the second pane at 0px, even though 80px takes the seam to the same advertised endpoint. The pane should keep its 80px width when the seam runs out of travel.
- evidence: read
- severity: medium
- fix: src/layout/strip/reach.ts
- size: function
- cause: trailing resize assumes the following pane always controls the rightmost edge
- confidence: sure

## Neighbor resize uses pane width as pointer travel when an end-aligned negative gap makes the seam stall
- where: src/layout/strip/drag/dispatch.ts:107 (proposeStrip)
- scenario: Use fixed widths of 100px and 60px in a 200px strip with `justify: 'end'`, `gap: -80`, and `resizeMode: 'neighbor'`. The seam starts at x=200 because the first pane supplies the rightmost edge. Drag 30px left. The proposal trades 30px, producing widths of 70px and 90px and placing the seam at x=190. A trade of 50px produces widths of 50px and 110px and puts the seam at the requested x=170. The initial 20px of width transfer leaves the seam stationary and needs to be included when inverting the visible seam position.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: neighbor dispatch only inverts rendered seam geometry in overlap mode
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
