## Renaming a flexible root can make its sidebar grow beyond what the ceiling requires
- where: src/workspace-sizes.ts:151 (solveConnectedSizes)
- scenario: A 500px-wide upper and lower row share a left sidebar saved at 100px and each have their own right sidebar saved at 100px. Give the upper center a 200px ceiling and the lower center a 100px ceiling. If the upper center's ID sorts first, the upper row first grows its two sidebars to 150px, then the lower row takes the shared left and its own right sidebar to 200px each. The upper right is left at 150px even though 100px meets the upper ceiling once the left grows. If the lower ID sorts first, the upper right stays at 100px. The layout should keep that saved 100px in either case, as in the existing “raises none further than the row that needs it most” case.
- evidence: read
- severity: medium
- fix: src/workspace-sizes.ts
- size: function
- cause: sequential ceiling proposals retain earlier growth after a shared root supplies the same room
- confidence: sure

## Fixed margins can make one sidebar track count as two
- where: src/workspace.ts:332 (groupColumns)
- scenario: In a 520px-wide workspace, two stacked 90px left sidebars occupy the same 220px CSS track. The upper one has a 130px right margin and the lower one has a 130px left margin, so their measured boxes are at x=0 and x=130. The main pane is 300px wide with a 300px floor. With saved sidebar widths of 140px and 90px, grouping compares only their disjoint border boxes and budgets two columns. The solver draws the upper sidebar at about 112px, so the CSS track grows to about 242px and leaves the main pane about 278px. The fixed margins make both sidebar footprints span the same track, so the main floor leaves each sidebar at most 90px.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: column overlap uses border boxes while the budget uses margin-inclusive extents
- confidence: sure

## A zero-width sidebar can borrow room from a separate staggered track
- where: src/workspace.ts:345 (groupColumns)
- scenario: Use the staggered layout from the workspace tests with a 300px main pane at its 300px floor, an upper right sidebar 80px wide at x=300, and a lower right sidebar saved at zero at x=380. The lower sidebar is in a separate track, but zero width bypasses the along-axis overlap test. Drag the lower handle 40px left and dispatch saves a 40px width because the upper track already consumes 80px in the merged column. The separate lower track actually adds 40px to the row; the drag should leave it at zero while main is at its floor.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: zero extent unconditionally bypasses the track alignment test
- confidence: sure

## A single-root resize publishes its change before recording the write for cancellation
- where: src/workspace.ts:1024 (dispatchWorkspaceSeam)
- scenario: A headless host captures a regular sidebar seam and supplies a fresh drag log. Its synchronous `node.hintsChanged` listener cancels the gesture with `restoreSeam(store, capture, undefined, log)` when the new width crosses the host's limit. On a drag from 200px to 240px, the listener runs inside the standalone `setHints` call before `logHint`; cancellation returns true but sees no writes and leaves 240px in place. If the same dispatch also has a sibling size to save, the outer transaction puts the log entries in place before the listener runs and cancellation restores the sizes.
- evidence: read
- severity: low
- fix: src/workspace.ts
- size: line
- cause: the single-root path commits the hint before recording gesture ownership
- confidence: sure

## Files read

src/workspace-sizes.ts
src/workspace.ts

<!-- done: 4 findings, files read: 2 -->
