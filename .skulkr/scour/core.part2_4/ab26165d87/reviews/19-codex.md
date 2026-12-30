## The ceiling solver keeps the first full fit even if it moves more sidebars
- where: src/workspace-ceilings.ts:138 (fitCeilings)
- scenario: Two stacked 50px sidebars A and B serve an upper pane whose ceiling requires a 100px-wide sidebar track. Only A also serves a lower pane, alongside a 50px sidebar D, with a floor that leaves A and D 100px combined. The proportional pass tries to grow both A and B and exceeds the lower budget. In the fallback, if A comes first in the stack, its supplier branch fits both limits by making A 100px and shrinking D to zero. The search stops at that full ceiling score. Growing B alone to 100px would fit the same limits while leaving A and D at their saved widths, which the solver's secondary objective is meant to prefer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: branch pruning ignores the secondary objective
- confidence: sure

## A seam drag overwrites saved widths in an independent row
- where: src/workspace.ts:710 (sharedSiblings)
- scenario: One fixed CSS-width sidebar spans two rows and has no hints.size. Each row has its own flexible center and a separate saved-width sidebar on the opposite side. The bottom sidebar is saved at 200px and currently drawn at 100px to leave its center's floor. Drag the top row's opposite sidebar. The sibling walk goes through the fixed CSS sidebar into the bottom row and saves the bottom sidebar at 100px. The fixed sidebar cannot change in this drag or transmit a budget change, so the bottom row should retain its 200px preference and recover it when room returns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sibling reachability crosses an unsaved fixed-width root
- confidence: sure

## Unreachable ceilings can make a multirow workspace solve exponentially many programs
- where: src/workspace-ceilings.ts:85 (fitCeilings)
- scenario: A dashboard has twelve rows with their own flexible centers and two stacked left panes per row. Each left pane is saved at 50px and capped at 75px. A fixed 50px saved right sidebar spans the rows. Each center's ceiling needs 150px in sidebar tracks, and its floor allows at least that much. The actual track total is at most 125px per row. The relaxed left-track variable has no supplier-derived upper bound, so every row without a selected supplier can still claim 150px. Both choices in every row give the same 125px real result, and the primary-score prune cannot discard a partial assignment. The search visits the binary tree of supplier assignments, building and solving a dense program at each node during arrangement and resize dispatch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relaxed track variables ignore the maximum attainable member width
- confidence: sure

## A stacked sidebar’s seam moves only half the drag distance while its wider neighbor holds the track
- where: src/workspace.ts:271 (resolveSeam)
- scenario: Two left-aligned x sidebars stack at widths 100px and 200px beside a center whose left edge is at x=200. The narrow sidebar's seam is centered at x=150 in the gap. Drag it 20px right with ample room under all limits. Its width becomes 120px, but the wider sidebar still holds the center at x=200, so the next measured seam is at x=160 while the pointer is at x=170. The gap-mounted handle should track the drag across the narrower pane's available travel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unit drag delta drives an edge that contributes only half the handle position
- confidence: sure

## A working right-hand stacked seam reports a disabled resize range
- where: src/workspace.ts:739 (seamAffordance)
- scenario: An x seam sizes a 100px right-hand sidebar stacked with a 200px sidebar against a 300px center whose floor is 300px. The shared width is 500px. The narrow sidebar can shrink to zero or grow to 200px without squeezing the center below its floor. The seam's dispatch range is therefore 300–500, but reportMax clamps valueMin, valueNow and valueMax all to 300. The built-in separator exposes aria-disabled even though pointer and keyboard resize still work.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the reported range caps seam travel at the flexible pane's fixed width
- confidence: sure

## Files read

src/workspace-ceilings.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 5 findings, files read: 3 -->
