## Fixed margins can make stacked roots spend the same workspace width twice
- where: src/workspace.ts:332 (groupColumns)
- scenario: In a 500px-wide workspace, stack two roots in one 200px-wide track to the left of a 300px center whose minimum is 200px. The top root measures x=0, w=80 with a 120px right margin. The bottom measures x=120, w=80 with a 120px left margin. Both have a saved width of 180px, and both seams size their respective stacked roots. Each could be drawn at 180px, since their shared track would then be 300px wide. Their border boxes do not overlap along x, so the code counts two 200px columns and shrinks the saved widths to 130px each.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: column grouping tests border boxes without the fixed margins used by the size budget
- confidence: sure

## A hints listener can record a reentrant workspace drag out of order
- where: src/workspace.ts:1019 (dispatchWorkspaceSeam)
- scenario: Start a two-root seam at 200px. In a one-shot node.hintsChanged listener, dispatch another 20px step using the same drag log as the first 20px step. The listener runs during the first setHints call, so the log records 220→240 before 200→220. Undo treats the final 240px as a newer external change and leaves it in place instead of restoring 200px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the single-root write publishes before recording drag ownership
- confidence: sure

## Files read

src/workspace-sizes.ts
src/workspace.ts

<!-- done: 2 findings, files read: 2 -->
