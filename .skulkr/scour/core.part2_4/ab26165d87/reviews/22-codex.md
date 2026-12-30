## The ceiling solver keeps the first fitting stacked sidebar split even when it moves more saved width
- where: src/workspace-ceilings.ts:131 (fitCeilings)
- scenario: An upper pane shares a left track with stacked sidebars saved at 20px and 50px (in that order), plus a right sidebar saved at 50px. Its ceiling requires the tracks to hold 160px together. A lower pane served only by the right sidebar limits that sidebar to 60px. The proportional trial grows both tracks to 80px and fails the lower floor check. The fallback can reach 160px by growing the 20px sidebar to 100px and the right sidebar to 60px, moving 90px in all. It stops at that first full-score branch. Growing the 50px sidebar to 100px and the right sidebar to 60px moves only 60px and meets the same constraints, so it should win under the solver's secondary objective.
- evidence: read
- severity: low
- fix:
- size: function
- cause: branch pruning compares only the primary objective
- confidence: sure

## A fixed sidebar margin changes the ratio used to share a center pane's room
- where: src/workspace-sizes.ts:224 (shrink)
- scenario: Two opposite sidebars are saved at 100px each, with a fixed 40px margin on the left sidebar and no margin on the right. Shrink the window until the center's floor leaves 120px for both tracks. After paying the fixed margin, the documented equal saved-size ratio gives each sidebar 40px. The fitter instead scales the 140px and 100px margin-box widths by one half, then subtracts the 40px margin, drawing the left sidebar at 30px and the right at 50px. The ceiling growth path also uses margin-box widths as proportional weights.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed margins included in proportional weights
- confidence: sure

## An unattainable center ceiling can make workspace layout search every stacked supplier combination
- where: src/workspace-ceilings.ts:136 (fitCeilings)
- scenario: A dashboard has 12 distinct staggered sidebar tracks beside one tall pane, with two stacked roots per track. Both roots in each track are saved at 50px and capped at 100px. One root also serves a second pane with no binding size limits, joining the two groups. When the tall pane's ceiling requires 1201px of sidebar tracks and its floor allows at least that much, the proportional trial reaches the true maximum of 1200px and sends the problem to the fallback. Until every track has a concrete supplier, an unassigned track's cap variable can supply the extra pixel in the relaxation. Even after finding the best 1200px split, the search still explores at least the binary combinations of the two suppliers per track, solving thousands of tableaux synchronously during layout or resize. The roots' caps already prove the extra pixel is unattainable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relaxed column caps have no upper bound from their members' ceilings
- confidence: sure

## Files read

src/workspace-ceilings.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 3 findings, files read: 3 -->
