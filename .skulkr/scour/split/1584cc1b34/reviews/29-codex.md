## The slot-only strict check subtracts an assigned pager's bar twice
- where: src/split/fit.ts:596 (flattenShortfall)
- scenario: Use an assigned page strategy wrapping a filled horizontal strip, with a 24px page bar and the target on page zero. A headless caller passes the target's 200×100 drawn slot and a 60×90 strict floor, with no rowSize or recorded viewport. The new pane also belongs to page zero, so this flattens. The isolated layout passes the 200×100 slot back through the pager, leaving only 76px of height and refusing. The actual page body already has 100px of height and can fit both floors.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: slot-only admission reruns the whole wrapper at the inner slot dimensions
- confidence: sure

## A registered strip can admit a strict split whose new pane is hidden by zoom
- where: src/split/row.ts:63 (layOutRow)
- scenario: Register a strip extension that delegates layout to stripStrategy, set zoom to the target pane, and call a same-axis strict split with a size large enough for both floors, without a known viewport or rowSize. The slot-only layout clears zoom, sees both panes, and commits. The registered renderer still draws only the zoomed target. The same split with the built-in strip refuses.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: slot-only registered layout erases the authored zoom before checking placement
- confidence: sure

## Strict root reconfiguration forgets the headless renderer's registry
- where: src/split/fit.ts:495 (assertSplitFits)
- scenario: A headless caller draws a stack root with runStrategyForContainer and passes a registry whose grid renderer withholds a second pane. A strict grid split with room for two built-in grid cells commits, then the caller uses the same registry and the second pane is unplaced. Switching strategy invalidates the headless note before admission resolves grid, and reconfiguration captured no registry from that note, so admission uses the built-in grid.
- evidence: read
- severity: medium
- fix: src/split/apply.ts
- size: function
- cause: renderer inputs are resolved only after the strategy installation changes
- confidence: sure

## Flattening can put a new tile beside a pane that only floats
- where: src/split/mode.ts:34 (resolveMode)
- scenario: Mount two measured views on the same parent. The older view draws the target as a floating palette over a strip, and the newer view uses a plain strip and excludes the target via includeChild. A same-axis split with a groupId flattens because the plain strip says it would tile the target, even though that view never admits it. The new pane appears in the row instead of splitting the palette in the only view that shows it.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: mode selection tests tiling without checking admission in the same view
- confidence: sure

## Strict wrapping commits when a departure hook hides the previously visible target
- where: src/split/fit.ts:399 (assertSplitPanes)
- scenario: Split a visible pane across its parent's axis. The parent's registered departure hook hides departing panes through store.hideNode and leaves the target in the new group. With room for the surviving new pane and a positive strict floor, the split commits, leaving the original invisible. Admission checks the target's parent but drops it from the required placements based on its post-hook lifecycle, even though it was visible when the split began.
- evidence: read
- severity: medium
- fix: src/split/limits.ts
- size: function
- cause: the required visible panes are recomputed after mutation
- confidence: sure

## Strict wrapping measures the new panes at the old slot size even when the holder assigns a smaller slot
- where: src/split/fit.ts:368 (assertReplacementDrawn)
- scenario: A mounted holder uses a custom layout that gives ordinary panes the full body height of 300px and caps group chrome at 120px. Strictly split a visible pane vertically with size 300px high and two 80px height floors. The holder places the new wrapper, so the replacement check passes, and the inner strip is tested at the old 300px height. The real wrapper receives 120px and its two panes cannot fit inside it at their floors. This happens with a visible, noncollapsed wrapper.
- evidence: read
- severity: medium
- size: function
- cause: the replacement check discards the holder's measured replacement extent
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
