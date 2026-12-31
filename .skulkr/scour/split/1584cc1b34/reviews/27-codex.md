## A strict grid wrap can leave the original pane narrower than its floor
- where: src/split/fit.ts:357 (assertReplacementDrawn)
- scenario: In a mounted 300px horizontal strip with fill enabled, put a 220px width floor on one of two otherwise unsized panes. Strict-split that pane into a one-column grid with two rows, passing its current slot as strict.size and enough height for both rows. The original slot is at least 220px, but the grid wrapper inherits no minimum-width hint and grid exposes no limits query. The strip can give the two resulting siblings 150px each. The replacement check accepts the wrapper because it has a placement, then admission lays out the grid at the old width and commits. The finished grid draws the original pane at 150px and should have been refused.
- evidence: read
- severity: medium
- size: function
- cause: replacement placement checked without its settled extent
- confidence: sure

## A strict slot-only split charges an existing wrapped row's padding again
- where: src/split/row.ts:63 (layOutRow)
- scenario: Register floatingStrategy(stripStrategy) with options inner: { axis: 'x', fill: true, padding: 10 } and no viewport for the parent. Strict-split one tiled pane along x with strict.size.w of 100 and minSize.w of 50. The two new slots and a zero gap fit exactly inside the original pane's 100px slot. The isolated-row check zeros the floating layer's padding while leaving inner.padding at 10. The inner strip draws or reports overflow for the resulting 80px budget and strict split rejects a split that fits the slot.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: slot-only options patched at the outer wrapper
- confidence: sure

## Split mode follows a view that filters out the target
- where: src/split/mode.ts:33 (resolveMode)
- scenario: Mount two measured ContainerHosts for the same parent and strategy ID. The view that includes the target resolves the ID to a stack. The newer view resolves it to a horizontal strip and filters the target out. Split the target along x. resolveMode sees the newer view's row and its tiles check deliberately ignores host admission, so the split inserts a sibling into the parent. In the target's stack view the sibling is another tab and the target never splits side by side. The stack view should cause a wrap.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: mode selected before resolving the target's drawing view
- confidence: sure

## A view where the target is unplaced can mask its disappearance from another view
- where: src/split/fit.ts:147 (judgingView)
- scenario: Mount two measured hosts of a grid with maxItems: 1 and children A then B. In the older host admit only B, so it draws B. In the newer host admit both, so it draws A and leaves B unplaced. Strict-split B with a wrapper and ample space for the inner panes. judgingView chooses the newer host because its filter admits B, holderLayout reports B was unplaced, and assertReplacementDrawn skips the check. The older host's filter admits only B, so the replacement disappears from the view where the original was drawn. Admission should check the view that actually placed B and refuse the split.
- evidence: read
- severity: medium
- size: function
- cause: host admission used as a proxy for actual placement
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
