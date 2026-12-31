## Split mode can follow a view that excludes the target
- where: src/split/mode.ts:34 (resolveMode)
- scenario: Mount two measured hosts for one parent. The host showing the target resolves its strategy ID to a horizontal strip. The newer host filters out the target and resolves that same ID to a grid. A horizontal split with one new ID and no group ID fails with split-missing-group-id because mode selection uses the newer host. The target's view calls for a flatten. Strict admission already has a separate target-view selection that would choose the strip host.
- evidence: read
- severity: medium
- fix: src/split/fit.ts, src/split/apply.ts
- size: design
- cause: mode selection and admission resolve different hosts
- confidence: sure

## A measured registered row can ignore the strict slot budget
- where: src/split/fit.ts:595 (flattenShortfall)
- scenario: Register a copy of stripStrategy with fill enabled and mount it at 400px wide with two equally sized panes. Horizontally split one 200px pane with strict.size.w = 200 and strict.minSize.w = 120, omitting rowSize. All three settled panes can reach 120px in the full viewport, so the registered path commits even though the two split panes need 240px in the original slot. The built-in path refuses the same split, and rowSize is the documented opt-in to borrowing from siblings.
- evidence: read
- severity: medium
- size: function
- cause: registered slot check runs only without a viewport
- confidence: sure

## A whole-row strict split can reject padding its registered renderer never uses
- where: src/split/row.ts:154 (rowFlattenShortfall)
- scenario: Mount a registered strip whose layout normalizes padding to zero, with an authored padding of 80 and a viewport 120px wide. Split a 60px pane into two with 30px floors and rowSize set to that viewport. The registered layout can draw all three panes at 40px, but the precheck rejects because it budgets 160px of padding the strategy never reads.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: generic padding budget overrides registered geometry
- confidence: sure

## A headless pager subtracts its bar twice from a strict split's slot
- where: src/split/fit.ts:596 (flattenShortfall)
- scenario: Register an assigned pageStrategy over a horizontal strip with a 40px page bar. On page 0, a pane occupies a 200×100 slot inside a 200×140 viewport. Call split with strict.size = { w: 200, h: 100 } and 80px height floors, supplying neither rowSize nor a host or headless layout note. Mode selection can flatten on page 0, but admission passes the already bar-free slot to the outer pager, which reserves another 40px and rejects panes that would actually have 100px of height.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: slot projection retains the outer pager's geometry
- confidence: sure

## Strict wrap checks that the replacement has a rect and discards its size
- where: src/split/fit.ts:370 (assertReplacementDrawn)
- scenario: Mount a registered dashboard layout that gives panels a 300px-wide slot and group cards a 150px-wide slot based on LayoutItem.kind. Grid-split a displayed panel into two columns with 100px width floors and strict.size.w = 300. The live holder still places the new group, so the check passes and the grid is tested at the old 300px width. Its actual 150px slot gives each pane 75px, below the requested floor. There is no collapse policy in this path.
- evidence: read
- severity: medium
- size: function
- cause: settled holder geometry discarded after checking presence
- confidence: sure

## Strict wrap can miss the view that actually drew its target
- where: src/split/fit.ts:156 (judgingView)
- scenario: Give a strip two mounted views with overflowMode unplaced. A newer narrow view admits the target through its filter but withholds it for lack of width. An older wide view draws the target and has a filter that admits panels but excludes groups. A strict perpendicular split using the wide view's target size commits because the newer view is chosen and its wasDrawn flag is false. The older view loses the pane it drew when it filters out the replacement group.
- evidence: read
- severity: medium
- size: function
- cause: view selection checks host admission without checking placement
- confidence: sure

## Files read

src/split/apply.ts
src/split/config.ts
src/split/fit.ts
src/split/group.ts
src/split/limits.ts
src/split/locks.ts
src/split/mode.ts
src/split/row.ts

<!-- done: 6 findings, files read: 8 -->
