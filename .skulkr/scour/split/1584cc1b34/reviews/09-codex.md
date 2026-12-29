## Strict flatten can drop a drawn sibling through the host filter
- where: src/split/row.ts:85 (rowFlattenShortfall)
- scenario: A host's `includeChild` shows sibling A until a replacement or detail pane N exists, and always includes B and N. With sufficient room, split B with `strict.rowSize` and N as the new pane. The before layout shows A, but A is absent from `after.items`, so the split commits despite pushing a previously drawn sibling out. The same loss through the strategy's placement map is rejected.
- evidence: read
- severity: medium
- size: line
- cause: sibling preservation starts from the post-split filtered input
- confidence: sure

## Strict flatten treats floating windows as part of the strip's overflow
- where: src/split/row.ts:100 (rowFlattenShortfall)
- scenario: A 500px-wide `floatingStrategy(stripStrategy)` host has a 600px-wide floating window and a tiled pane. Splitting the tile in x with `strict.rowSize` succeeds geometrically for the tiled panes, but the existing window drives both the placement bounds and the merged overflow above 500px and the split throws. Only the tiled row's growth should affect this check.
- evidence: read
- severity: medium
- fix: src/split/fit.ts, src/layout/floating.ts
- size: design
- cause: the row's geometry is taken from the combined tiled and floating result
- confidence: sure

## Strict root reconfiguration can admit a split its host cannot draw
- where: src/split/fit.ts:249 (assertSplitFits)
- scenario: A mounted root uses a registry with grid but no strip. Call `store.split(root, { direction: 'x', newIds: [newPane], strict: { size: { w: 500, h: 200 }, minSize: { w: 80, h: 40 } } })` on a root with one ordinary visible child. Admission runs the built-in strip and sees two panes at their floors, then commits. The host looks up the newly installed `strip` in its registry and draws no panes. A strict split should refuse when the renderer cannot place its panes. The same hard-coded admission also bypasses a registry's replacement for the built-in strategy.
- evidence: read
- severity: medium
- size: function
- cause: admission bypasses strategy resolution for the finished container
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

<!-- done: 3 findings, files read: 8 -->
