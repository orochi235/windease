## An inactive dimension cap clears an active grid item limit
- where: src/split/config.ts:44 (reconfiguredGridPatch)
- scenario: Reconfigure a grid root that already has `maxItems: 3` with `store.split(root, { direction: 'grid', cols: 2, into: 2, newIds: [newPane], config: { maxCols: 4 } })`. The merged config loses `maxItems`, so a fourth child can be placed. Grid ignores `maxCols` when `cols` is set, so the two caps are compatible and the existing item limit should survive the merge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checks cap presence without resolving dimensions
- confidence: sure

## A split suspends unrelated locks inside strategy hooks
- where: src/split/apply.ts:33 (splitNode), src/split/apply.ts:239 (unsplitNode)
- scenario: A mounted parent strategy has a `depart` hook that calls `store.patchPlacement` to resize a resize-locked sibling. On an ordinary move the lock refuses the hook's write. On a wrapping split the same hook runs synchronously inside the lock suspension and the sibling's resize commits. The same scope exposes unsplit's synchronous `land` hook to the bypass. A split without `force` should only exempt its own internal writes.
- evidence: read
- severity: medium
- fix: src/split/group.ts, src/store/participants.ts
- size: design
- cause: ambient lock suspension spans user callbacks
- confidence: sure

## Strict flatten measures a resting row during an active drag
- where: src/split/limits.ts:118 (strictPane)
- scenario: Mount a horizontal strip with an empty container whose collapse policy returns zero at rest and holds 160px during an accepting drag. With the drag active, split another pane in that row using `strict.rowSize` of 300px and a 100px width floor. The fit check drops the empty container to zero and admits the split, while the host's current drag layout reserves 160px and cannot fit both 100px panes in the remaining 140px. The fit check should use the collapse state of the row the caller measured.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: unhosted projection drops collapse drag input
- confidence: sure

## Strict flatten ignores the viewport recorded by a headless renderer
- where: src/split/fit.ts:303 (flattenShortfall)
- scenario: In a 200px strip with `overflowMode: 'unplaced'`, keep two visible 100px panes pinned and a third, formerly visible 100px pane hidden. Record the current row with `runStrategyForContainer`. Split the hidden pane on the strip's axis with its last visible slot as `strict.size` and a 50px minimum, omitting `rowSize`. The slot check admits the new pane, but the full row withholds it behind the two pinned panes. The same geometry with a mounted ContainerHost refuses the split because that path reads the viewport.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: viewport lookup only checks mounted hosts
- confidence: sure

## Strict flatten misses newly clipped siblings at the leading edge
- where: src/split/fit.ts:245 (rowFlattenShortfall)
- scenario: In a 500px horizontal squeeze strip with `fill: false`, `defaultItemSize: 100` and `gap: -160`, put two fixed 200px panes in order. Strictly split the first pane with `rowSize` supplied and a 100px minimum. Before the split the sibling starts at x=40. After it the first pane and the new 100px pane fit, but the sibling starts at x=-20. Strip reports the 20px as `overflow.left`. The fit check drops that field and the sibling's rect, so it accepts a row that crosses its leading edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projects trailing overflow only
- confidence: sure

## Splitting the only pane on an assigned page sends the new pane to another page
- where: src/split/mode.ts:40 (resolveMode), src/split/fit.ts:279 (flattenShortfall)
- scenario: Show page 1 of an assigned pager over a horizontal strip, with one visible pane assigned to page 1 and no explicit page count. Split that pane horizontally. The mode check tests an empty placement by replacing the incumbent in its calculation. That removes the only page-1 assignment, clamps the simulated pager to page 0, and makes the hypothetical pane appear eligible. The actual split keeps the incumbent on page 1 and registers the new pane on page 0. Strict flatten also accepts this case because it filters out the new pane before checking fit. Mode selection should evaluate the incoming pane alongside the incumbent.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: tests a replacement to predict an insertion
- confidence: sure

## Files read

src/split/apply.ts
src/split/config.ts
src/split/fit.ts
src/split/group.ts
src/split/limits.ts
src/split/locks.ts
src/split/mode.ts

<!-- done: 6 findings, files read: 7 -->
