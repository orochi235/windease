## A strict root split can install a strategy its mounted host cannot render
- where: src/split/fit.ts:103 (customLayout)
- scenario: Mount a strip root in a ContainerHost whose registry contains only strip, then strictly split the root into a two-column grid with ample room. Store.split installs grid, the mounted host resolves no strategy, and the strict check falls back to the built-in grid and succeeds. The host returns no placements, including for the new pane. The strict split should refuse and leave the strip in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Missing mounted strategy and built-in strategy share a fallback result
- confidence: sure

## Strict wrapping checks the old slot dimensions even when the replacement is drawn smaller
- where: src/split/fit.ts:251 (assertReplacementDrawn)
- scenario: A mounted custom layout gives panels a 300×200 slot and groups a 300×80 slot, a distinction it can make by item kind. Split a panel vertically with strict.size 300×200 and a 60px height floor. The replacement group is placed, so the holder check passes. The inner strip is tested at 200px tall even though its two panes have only 80px in the actual group. A strict split should refuse when the replacement is placed but cannot contain its panes at their floors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Replacement geometry is reduced to a presence check
- confidence: sure

## Strict wrapping can succeed after a departure hook moves the original pane elsewhere
- where: src/split/fit.ts:334 (assertSplitFits)
- scenario: A mounted source container has stored strategy state and a depart hook that routes the departing pane to a third container. Wrap the pane with direction y and strict sizing large enough for the requested split. moveIntoSplit initially inserts the target into the wrapper and the departure hook moves it away. The wrapper stays in the old slot and gets the new visible pane. The strict check lays out just that pane and accepts even though the original pane has no place in the split. Validate the intended pane membership after the hooks settle.
- evidence: read
- severity: medium
- fix: src/split/group.ts
- size: function
- cause: Admission checks remaining children without checking that the target remained
- confidence: sure

## Strict two-axis splits reuse the first column's capacity for later columns
- where: src/split/fit.ts:151 (columnsPlacementShortfall)
- scenario: Strictly wrap a hidden target into two columns of two slots each. The mounted source has stored strategy state, and its depart hook sets maxItems to 1 on the first column, which has one visible pane beside the hidden target. The second column keeps the normal unlimited config and has two visible panes. With ample geometry both columns fit, but the capacity check reuses the first column's limit and refuses the second.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Per-column layout options are read once from the first column
- confidence: sure

## A registered strip delegate makes strict split reject a correctly collapsed pane
- where: src/split/fit.ts:115 (customShortfall)
- scenario: Register a strip delegate that spreads stripStrategy and forwards layout to it, for example to log placements. In a 300px root with an empty child container whose normal width floor is 100px, let the collapse policy hold that child at 24px. Strictly reconfigure the root to a horizontal strip and add a pane with a 50px floor. Both panes fit. The built-in check accepts the held 24px slot, while the identical delegated layout fails because it is compared with the empty container's 100px resting floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Custom placement checks omit the floor exception for held panes
- confidence: sure

## A strict flatten ignores undersized placements in the mounted row
- where: src/split/fit.ts:424 (flattenShortfall)
- scenario: Mount a custom row strategy that divides its space into equal cells and reserves half the viewport for a side rail when a third child arrives. In a 600px viewport the target starts at 300px. Split it horizontally with strict.size set to that slot and a 120px width floor, omitting the optional rowSize. The synthetic two-pane strip fits in 300px, and the real row places every pane at 100px, so the presence checks pass and the split commits below its requested floor. Admission should account for the actual placements of the split panes when it has them.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: The renderer's placements are only checked for presence without rowSize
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
