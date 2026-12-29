## An equal-width fixed sidebar disappears from the shared width budget
- where: src/workspace-sizes.ts:69 (unsavedExtent)
- scenario: Two non-flexing left sidebars are stacked at 200px each next to one center pane. Only the upper sidebar has a saved width of 200px. The center is 300px wide with a 200px minimum, and a right sidebar is 100px wide. Drag the upper left sidebar down to 100px, then drag the right sidebar wider before the next measurement. The solver treats the unsaved lower sidebar as if it shrank with the upper one, so it lets the right sidebar grow to 300px instead of stopping at 200px. The lower sidebar still occupies its CSS width of 200px. Equal measured widths are possible for independent fixed-size sidebars under the documented setup.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: measured width equality used to infer CSS sizing dependence
- confidence: sure

## Dragging an unlocked seam saves a width that a different seam's resize lock protects
- where: src/workspace.ts:611 (sharedSiblings)
- scenario: A left sidebar shares two rows with two flexible center roots. The upper row also has its own right sidebar. Give both sidebars saved widths of 200px and a center floor that makes them draw at 150px. Lock resize on the lower center root. Both handles on the left sidebar now disappear because its lower seam is locked. Drag the upper right sidebar. The dispatch still changes the left sidebar's saved width from 200px to 150px because it checks the sidebar's own lock but omits the lower endpoint's lock. When space returns, the left sidebar has lost the 200px width the lock should have preserved.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: sibling writes bypass the seam group's resize lock check
- confidence: sure

## The ceiling solver can leave a center too wide even when every limit can be met
- where: src/workspace-sizes.ts:115 (settle)
- scenario: Arrange three rows. One tall left sidebar serves the top and middle rows, one tall right sidebar serves the middle and bottom rows, and a separate right sidebar serves only the top row. All three saved widths are 100px. At those widths, the top center needs its sidebars to take another 120px to meet its maximum, the bottom center needs its sidebar to take another 50px, and the middle center's minimum allows only 80px extra across the two tall sidebars. The solver settles the top first because its proportional increase is 60%, versus the bottom's 50%. It gives 60px to each top sidebar, leaving only 20px for the bottom, whose center remains 30px over its maximum. Giving the left, top-only right, and tall right sidebars 30px, 90px, and 50px extra meets all three limits.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: greedy allocation does not revisit earlier raises when they exhaust another row's budget
- confidence: sure

## A scaled root's seam applies its child-derived floor in the wrong units
- where: src/workspace.ts:121 (floorOf)
- scenario: A workspace sidebar contains a strip whose children require 100 layout pixels in width. Put the sidebar under a 2× scale relative to the workspace and leave room in the neighboring pane. The adapter measures and dispatches in workspace coordinates and converts the returned width back to CSS pixels. The core uses the 100 layout-pixel floor as 100 workspace pixels, so the seam can write a rendered width that the adapter turns into a 50px CSS width. The seam should stop at 200 workspace pixels to leave the children their 100 layout pixels. The same unit mismatch affects ceilings.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: design
- cause: unconverted root-local limits compared with workspace-coordinate extents
- confidence: sure

## Files read

src/view.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 4 findings, files read: 3 -->
