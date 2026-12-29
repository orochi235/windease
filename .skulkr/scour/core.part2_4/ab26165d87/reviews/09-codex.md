## An unrelated seam changes how a row divides room between resize-locked sidebars
- where: src/workspace-sizes.ts:103 (solveSizes)
- scenario: An independent 500px row has two 100px saved, resize-locked sidebars on opposite sides of a flexible center capped at 200px. With only this row, the solver gives each sidebar 150px. Add a seam between two roots in a separate row with no limiting hints. The proportional pass now skips the locked tier because the workspace has multiple groups. The fallback meets the first row's 300px sidebar target by assigning the whole extra 100px to one sidebar, since its linear objective gives the same score to any split and selects a vertex. The original row should keep its proportional split when an unrelated row is added.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: workspace-wide group count selects the sizing algorithm
- confidence: sure

## A stacked sidebar can use room reserved for its larger seam gap
- where: src/workspace.ts:472 (sharedGroups)
- scenario: In a 400px-wide workspace, a 100px top sidebar and a 180px bottom sidebar share the track left of a 220px center root. The top sidebar has a 20px right margin and the bottom sidebar has none. Both are aligned to the center track edge on their margin boxes. With a 200px center floor, dragging the top seam can save a width of 200px because the solver treats 200px as the entire sidebar track. The top sidebar and its margin actually take 220px, leaving the center 180px or causing the row to overflow if CSS enforces the center floor. The top seam should stop at a width of 180px.
- evidence: read
- severity: medium
- fix: src/workspace-sizes.ts, src/workspace-ceilings.ts
- size: design
- cause: stacked column budgets omit differences in endpoint gaps
- confidence: sure

## Repeated declarations for a root pair can render a hide action that dispatch refuses
- where: src/workspace.ts:603 (liveResizeSeam)
- scenario: A host combines its base seam list with a feature list that enables hiding on the same sidebar pair. Both x seams size the sidebar, and only the second declares overshoot: 'hide'. Arrangement emits two handles with the same ID, including one that offers to hide at the floor. A headless renderer can arm that handle, but canCommitWorkspaceBury always looks up the first declaration, which has no bury action, and rejects the hide. One root pair should resolve consistently in rendering and dispatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arrangement emits every declaration while dispatch resolves the first matching ID
- confidence: sure

## A rolled-back seam dispatch leaves a write recorded in the caller's drag log
- where: src/workspace.ts:939 (dispatchWorkspaceSeam)
- scenario: A custom workspace host dispatches a +20px resize from 200px inside a store.transact that later throws. The store restores 200px, but the supplied written set still names the sidebar and the drag log still records a 200px-to-220px write. If the host then sets 220px independently and cancels the gesture using that log, the restore path can treat the host's 220px as the drag's own write and put back 200px. Rolled-back sizes should leave no ownership record in a gesture.
- evidence: read
- severity: low
- fix: src/store/transaction.ts
- size: function
- cause: write bookkeeping escapes the enclosing transaction
- confidence: sure

## Files read

src/workspace-sizes.ts
src/workspace.ts

<!-- done: 4 findings, files read: 2 -->
