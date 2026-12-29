## An unreachable ceiling in one row can change how a separate row divides its widths
- where: src/workspace-sizes.ts:118 (solveSizes)
- scenario: In a 500px row with a flexible center capped at 200px and two sidebars saved at 100px each, arrangeWorkspace draws both sidebars at 150px. Add a separate row whose only sidebar has no saved width and is too narrow to keep its flexible root under its ceiling. That row fails the global proportional-fit check and sends both rows to fitCeilings. The fallback minimizes total deviation from the saved widths, so 200px and 100px tie with 150px and 150px. The simplex chooses a tied endpoint, so the unrelated first row loses the documented proportional split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback couples independent sizing groups
- confidence: sure

## Revealing a shared sidebar can resize a locked neighbor
- where: src/workspace.ts:152 (revealResizeLocked)
- scenario: A hidden left sidebar with a saved width borders both the upper and lower panes of a stacked content area, and both horizontal seams size the sidebar. The lower pane has lock.resize. The upper seam still offers a reveal and canCommitWorkspaceReveal accepts it, because checking the lower seam sees the same hidden sidebar and discards the lower pane's lock. Showing the sidebar takes width from both panes. A reveal that would resize the locked lower pane should be refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lock scan treats the root being revealed as a neighbor that stays hidden
- confidence: sure

## Files read
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 2 findings, files read: 2 -->
