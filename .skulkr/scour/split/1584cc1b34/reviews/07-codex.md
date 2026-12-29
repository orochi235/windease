## An unchanged floating pane can block a strict split of the tiled row
- where: src/split/row.ts:100 (rowFlattenShortfall)
- scenario: Wrap a horizontal strip with 20px padding in floatingStrategy. Put a 100px floating palette at the right edge of the 400px viewport using the default 12px inset and a right-hand anchor. Strictly split a tiled pane with rowSize and ample space for both new tiled slots. The palette still ends at x=388, but the overflow check adds the strip's 20px trailing padding to its edge and throws NoSpaceError for 8px of fictitious overflow. The palette belongs to the floating layer and does not use the strip's padding.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: wrapper placements treated as tiled row bounds
- confidence: sure

## A strict full-row split rejects a capacity slot it can reuse from an already withheld sibling
- where: src/split/fit.ts:289 (flattenShortfall)
- scenario: In a 300px horizontal strip with zero gap, maxItems 2 and overflowMode 'unplaced', put a pane A with a 100px floor first and a sibling B with a 250px floor second. B is already withheld. Strictly flatten-split A into A and N with 100px floors and rowSize of 300px. Layout admits A and N and continues withholding B, but the preliminary capacity check counts all three and throws before the full-row comparison can see that B lost nothing.
- evidence: read
- severity: medium
- size: function
- cause: total candidate count checked before full-row admission
- confidence: sure

## A strict wrap can commit even when its parent collapses the new wrapper below the requested floor
- where: src/split/fit.ts:240 (assertSplitFits)
- scenario: In a 300px-wide horizontal strip, use a collapse policy that holds nested groups at 24px until opened, while leaving ordinary panels open. Split an ordinary panel vertically with a 100px width floor and pass its current roomy slot as strict.size. The new group matches the collapse policy, so the parent draws it 24px wide. The strict check only verifies that the parent's host includes the group, then sizes its contents using the old panel's width and commits. The panes actually receive a 24px cross extent and the split should reject.
- evidence: read
- severity: medium
- fix: src/split/limits.ts
- size: function
- cause: wrapper visibility checked without its drawn geometry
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
