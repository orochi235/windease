## The ceiling solver stops at a more disruptive stacked split
- where: src/workspace-ceilings.ts:164 (fitCeilings)
- scenario: Two 100px saved left panes A and B stack beside a tall center whose ceiling requires their track to take 200px. A also borders another flexible center in a row that shares a 200px budget with a third 100px saved sidebar C. The proportional proposal grows both A and B and breaks that row's floor, so the fallback branches. If A is listed first in the column, its branch reaches the full target by setting A to 200px and C to 0px. The search stops even though widening only B to 200px also fits both rows and changes 100 fewer pixels of saved widths.
- evidence: read
- severity: medium
- fix: src/workspace-sizes.test.ts
- size: function
- cause: branch pruning ignores the secondary objective when the primary score ties
- confidence: sure

## Meeting a shared ceiling can grow a zero-saved sidebar before a positive sidebar is full
- where: src/workspace-ceilings.ts:39 (fitCeilings)
- scenario: A sidebar saved at 100px can grow to 200px and serves two rows. One row also has an opposite sidebar saved at zero and needs 300px across the two sidebars to meet the center's ceiling. The other row has room for the positive sidebar to reach 200px. The fast fit grows the positive sidebar to 200px and still needs the fallback. When the zero sidebar's ID sorts first, the fallback can return 200px on the zero sidebar and leave the positive one at 100px. Both this split and 100px on the zero sidebar plus 200px on the positive one move 200px from saved sizes, so the secondary objective does not enforce the documented preference once it enables the zero sidebar.
- evidence: read
- severity: medium
- fix: src/workspace-sizes.test.ts
- size: design
- cause: tiers grant eligibility without preserving priority within the winning tier
- confidence: sure

## A fixed-width shared sidebar couples independent ceiling searches
- where: src/workspace-sizes.ts:100 (solveSizes)
- scenario: A dashboard has several center sections alongside one full-height 100px sidebar with a saved width and both limits set to 100px. Opposite it, each section has two stacked 100px panes with their own separate outer neighbors. Those neighbors' floors cap each pane at 100px, while each center's ceiling asks the stacked track for 150px. The fixed sidebar links every section in the solver even though its width cannot change. The relaxed solve can claim 150px per stack, but either real supplier tops out at 100px. The search retries both suppliers in one section for each supplier choice in the others. A dozen independent sections can therefore trigger thousands of tableau solves during an arrange or resize.
- evidence: read
- severity: medium
- fix: src/workspace-ceilings.ts, src/workspace-sizes.test.ts
- size: design
- cause: component discovery treats an immovable saved extent as a shared variable
- confidence: sure

## Files read

src/workspace-ceilings.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 3 findings, files read: 3 -->
