## Strict wraps can commit panes below their floors when the parent shrinks the replacement slot
- where: src/split/fit.ts:357 (assertReplacementDrawn)
- scenario: Attach a measured custom parent layout that draws items of kind panel 240px wide and items of kind group 80px wide. Register stripStrategy in the same renderer and strictly wrap the 240px panel into two horizontal panes with a 100px width floor each. The holder check sees that the group is placed, and the inner check still uses the old 240px width, so the split commits even though the group has only 80px for its two panes. Every child is visible and no collapse policy is involved.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: replacement geometry reduced to a placement boolean
- confidence: sure

## A strict split on an unmeasured pager counts its bar inside the target pane
- where: src/split/row.ts:63 (layOutRow)
- scenario: Register pageStrategy(stripStrategy) with a 40px page bar and a filling horizontal inner strip. With no viewport recorded, pass the incumbent's 200×100 slot as strict.size and request two panes with 80px height floors. Both can use the full 100px height beside each other. The slot trial reruns the pager inside that 100px and subtracts its bar again, so it throws no-space with 60px available.
- evidence: read
- severity: medium
- fix: src/split/fit.ts, src/split/row.ts
- size: function
- cause: outer strategy frame reapplied to an inner pane slot
- confidence: sure

## Split mode can choose siblings that appear on a different page from the target
- where: src/split/mode.ts:43 (resolveMode)
- scenario: Draw an assigned pager over a horizontal strip in two hosts. Both share page state 1. The target is on page 1 and only one host admits it. The other host admits a page-0 pane and clamps to page 0 because it admits no page-1 children. The aggregate arrangement answers that it tiles the target in the first host and a hypothetical unassigned pane in the second. A same-axis split therefore flattens and registers its new pane on page 0, where the view drawing the target cannot show it alongside the target. Wrapping would keep the target's page assignment on the new group.
- evidence: read
- severity: medium
- fix: src/split/mode.ts
- size: function
- cause: target and prospective sibling may pass tiling checks in different views
- confidence: sure

## Strict slot admission clears zoom before asking an unmeasured registered row to place the new pane
- where: src/split/row.ts:63 (layOutRow)
- scenario: Register a copy of stripStrategy, set zoom to the target pane, and make a strict same-axis split before the renderer has recorded a viewport. The slot-budget layout silently clears zoom and draws both panes, so the split commits. The registered row still has zoom set in the store and withholds the new pane when it renders. The built-in path refuses the same split even without a viewport.
- evidence: read
- severity: medium
- fix: src/split/row.ts, src/split/fit.ts
- size: function
- cause: slot projection drops visibility-affecting configuration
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

<!-- done: 4 findings, files read: 8 -->
