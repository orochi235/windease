## Connected rows skip ceiling fitting when only zero-saved or locked roots can grow
- where: src/workspace-sizes.ts:159 (solveConnectedSizes)
- scenario: A sidebar spans two stacked flexible panes, with an x seam sizing the same sidebar against each. Save the sidebar at 0px, measure each flexible pane at 600px, and give each a 500px maximum. Both groups need 100px from the sidebar and can fit it. The proportional pass skips zero-saved roots in connected groups, and the unchanged-map shortcut skips the ceiling solver, leaving both panes at 600px. The documented fallback should draw the sidebar at 100px.
- evidence: read
- severity: medium
- fix: src/workspace-sizes.test.ts
- size: line
- cause: map identity used as proof of feasibility
- confidence: sure

## A collapsed sidebar is charged to an unrelated track
- where: src/workspace.ts:343 (groupColumns)
- scenario: A CSS grid has two auto-width sidebar tracks separated by a 24px gap, with one sidebar in the top row of the first track and the other in the bottom row of the second track. Both have x seams against the main pane, which spans both rows. The first sidebar is saved at 0px at x=0, the second is CSS-sized to 100px at x=24, and the main pane is already at its 300px floor. The zero-width shortcut groups the separate tracks together and lets a 50px drag expand the first sidebar. The grid spends those 50px from the main pane, and the next measurement separates the tracks again and retracts the first sidebar. The first drag should respect the main pane's floor even before the sidebar opens.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: zero-width roots bypass along-axis track matching
- confidence: sure

## Disjoint content boxes with margins double-count one sidebar track
- where: src/workspace.ts:348 (groupColumns)
- scenario: Two sidebars stack in a single auto-width grid track, and the main pane beside them spans both rows. Each sidebar has 50px of content width and 100px of fixed margin, on the left for the top sidebar and on the right for the bottom one. Supply those margins through outside. Their boxes occupy x=100–150 and x=0–50, while both margin boxes occupy x=0–150. If the main pane measures 300px and has a 250px ceiling, the shared track needs to grow by 50px. Matching on content-box overlap instead creates two 150px columns and grows each saved content width by 25px. The actual track grows by only 25px, leaving the main pane at 275px.
- evidence: read
- severity: medium
- fix: src/workspace.test.ts
- size: function
- cause: column matching ignores the position of fixed margins
- confidence: sure

## Files read

src/workspace-sizes.ts
src/workspace.ts

<!-- done: 3 findings, files read: 2 -->
