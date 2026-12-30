## Fixed margins can make one shared track count as two
- where: src/workspace.ts:345 (groupColumns)
- scenario: A grid has a 180px sidebar track and a 320px main track. Two stacked 80px sidebars occupy the sidebar track, one with a 100px right margin and the other with a 100px left margin. Give the main root a 300px floor, save both sidebar widths at 100px, and arrange from these measurements with the margins in `outside`. The border boxes do not overlap along x, so the grouping counts two 180px columns and the solver returns 90px for each sidebar. Both 100px widths fit because they share one 200px track, leaving exactly 300px for the main root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: column matching ignores outside space
- confidence: sure

## Renaming a flexible root can widen a sidebar that already fits
- where: src/workspace-sizes.ts:145 (solveConnectedSizes)
- scenario: Two 500px rows share a left sidebar and each has its own right sidebar. All three sidebars are saved and measured at 100px. The upper center has a 200px ceiling and the lower center has a 100px ceiling. When the lower center ID sorts first, it grows the shared and lower sidebars to 200px and leaves the upper sidebar at its saved 100px. Rename the upper center so it sorts first and its pass grows the shared and upper sidebars to 150px. The lower pass then grows the shared and lower sidebars to 200px. The solver accepts the extra 50px on the upper sidebar even though the shared sidebar's final width already meets that row's ceiling with the upper sidebar at its saved size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sequential ceiling growth is never unwound after later rows grow shared roots
- confidence: sure

## Files read

src/workspace-sizes.ts
src/workspace.ts

<!-- done: 2 findings, files read: 2 -->
