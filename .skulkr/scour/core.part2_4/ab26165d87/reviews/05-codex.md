## An overfull row blocks growth that would take no room from it
- where: src/workspace-sizes.ts:315 (reachOf)
- scenario: A 100px sidebar borders an upper flexible root and also shares the lower flexible root's sidebar column with a stacked 300px sidebar whose minimum is 300px. The lower row has 400px total and its center wants at least 150px, so its column already exceeds the 250px budget by 50px. The upper row also has 400px total and its center has a 120px maximum. The shared sidebar can grow to 280px and satisfy the upper ceiling without changing the lower column's 300px width. The solver caps it at 250px and leaves the upper center at 150px.
- evidence: read
- severity: medium
- size: line
- cause: existing group deficit deducted from free space inside a column
- confidence: sure

## Growing stacked sidebars together can break another row's minimum
- where: src/workspace-sizes.ts:321 (roomFor)
- scenario: Upper and lower center roots share a tall left and right sidebar, each saved at 50px. The upper row also has a stacked 100px sidebar on each side, each already at its maximum. The upper center's ceiling needs the two columns to reach 220px combined. The lower center's floor allows only 180px combined for its two sidebars. The upper pass raises both tall sidebars directly from 50px to 110px, so the lower center loses 120px of room when it can give only 80px. Individual reach permits 130px each and roomFor charges only the growth above the upper columns' 100px, missing both jumps in the lower row. The upper ceiling should yield to the lower floor.
- evidence: read
- severity: medium
- size: function
- cause: shared growth budget omits jumps from a root's size to its column's extent
- confidence: sure

## A fixed-width sidebar can disappear from the sizing budget before its first drag
- where: src/workspace-sizes.ts:69 (unsavedExtent)
- scenario: On the left of a flexible center, stack two sidebars measured at 200px each. One has just received a saved size of 150px and the other still uses a fixed 200px opening width in CSS, as documented. A right sidebar is 100px wide and the center is 300px wide with a 250px floor. Before remeasurement, dragging the right sidebar wider can save 200px because the solver counts the left column at 150px. The fixed-width sidebar still takes 200px, so the center can spare only enough to let the right sidebar reach 150px. After measurement catches up, the right sidebar is drawn smaller again.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/react/Workspace.tsx
- size: design
- cause: equal measured widths treated as evidence that an unsaved root stretches
- confidence: sure

## Hiding with a held seam leaves a newly shown sibling's saved width changed
- where: src/workspace.ts:908 (dispatchWorkspaceSeam)
- scenario: Start a hide-enabled drag on the left sidebar while the right sidebar is hidden. The capture omits the right sidebar because it does not yet share the center. Show it while holding the seam. With 400px total, a 100px center floor and both sidebars saved at 200px, sharing draws each at 150px. The next drag move writes 150px to the right sidebar. Push the left sidebar past its floor and release to hide it. The gesture restores only the roots in the original capture, so the right sidebar keeps a saved width of 150px instead of the 200px it held before the drag wrote to it.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: live writes include siblings that joined after the hide capture
- confidence: sure

## Files read

src/view.ts
src/workspace-sizes.ts
src/workspace.ts

<!-- done: 4 findings, files read: 3 -->
