## The shared ceiling solver keeps the first feasible stacked supplier even when another requires less resizing
- where: src/workspace-ceilings.ts:132 (fitCeilings)
- scenario: Stack sidebars A and B in one column next to an upper flexible pane, with saved widths 50 and 90 and a required column width of 100. Let B also border a lower flexible pane whose opposite sidebar C is saved at 60, with a combined B+C budget of 150. The proportional pass tries B=100 and exceeds the lower budget. The ceiling solver first branches on A if it is first in the column, finds A=100, B=90, C=60, then exits at the full ceiling score. Choosing B=100 and C=50 instead also fits both rows and moves only 20px from the saved split instead of 50px. The solver's documented secondary objective never compares those solutions, and swapping the supplier order changes which sidebar grows.
- evidence: read
- severity: medium
- size: function
- cause: branch pruning compares only ceiling coverage
- confidence: sure

## A ceiling just beyond the sidebars’ caps can make layout enumerate every combination of stacked roots
- where: src/workspace-ceilings.ts:139 (fitCeilings)
- scenario: Give a flexible pane N staggered columns of sidebars, with two stacked, saved roots per column. Each root is saved at its own 100px maximum. Set the pane's ceiling so it needs 100N+1px from those columns, with ample floor budget. Connect a second flexible pane through one of the saved roots so the multi-row fallback runs. Every column can supply only 100px, but its relaxed cap has no upper bound from the member caps. Until every column has a selected supplier, the remaining relaxed cap can supply the missing pixel. Neither supplier in any column improves on the baseline, so the synchronous search walks all 2^N combinations each time the workspace lays out or dispatches a drag.
- evidence: read
- severity: medium
- size: function
- cause: relaxed column caps have no upper bound from their members
- confidence: sure

## Connected rows can give all extra width to a zero-saved pane while a positive pane still has room
- where: src/workspace-ceilings.ts:49 (fitCeilings)
- scenario: A left sidebar saved at 0px and a right sidebar saved at 100px flank a flexible pane that needs both sidebars to total 200px. Cap the right sidebar at 150px and let it also border another flexible pane with ample room so the connected-row fallback runs. The first tier grows the right sidebar to 150px. The next tier releases the left sidebar and solves again from the original 0/100 split. With a left sidebar ID sorting first, the equal-cost solution is 100/100. The documented priority calls for 50/150, as the single-row sizing path gives the positive sidebar its remaining 50px before growing the zero-saved one.
- evidence: read
- severity: medium
- size: function
- cause: later tiers discard earlier progress and price all growth equally
- confidence: sure

## Files read

src/workspace-ceilings.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 3 findings, files read: 3 -->
