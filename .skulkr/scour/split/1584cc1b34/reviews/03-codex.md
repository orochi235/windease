## Strict splitting can write a minimum height greater than a pane’s maximum height
- where: src/split/limits.ts:26 (checkedFloor)
- scenario: Give a visible pane maxSize.h = 60 and split horizontally with strict.minSize = { w: 40, h: 100 } in a 300 × 200 slot. Only the x maximum is checked. The strip stretches across the slot, so the placement check passes and the split persists minSize.h = 100 alongside maxSize.h = 60. The new strict floor should be refused, as it is when the same pane is hidden.
- evidence: read
- severity: medium
- fix: src/split/limits.ts
- size: function
- cause: maximum checks limited to the main axis while both floor axes are written
- confidence: sure

## Grid reconfiguration misidentifies which capacity options conflict
- where: src/split/config.ts:44 (reconfiguredGridPatch)
- scenario: A grid root has rows: 2 and maxItems: 4. A grid split supplying maxRows: 3 while retaining rows: 2 clears maxItems even though the explicit row count makes maxRows inactive. Conversely, if the root already has all three settings and a split supplies cols: 2, grid now ignores rows and activates maxRows. The patch leaves both active caps in place, so strict fit or the next grid layout throws invalid-grid-config.
- evidence: read
- severity: medium
- fix: src/split/config.ts
- size: function
- cause: cap conflicts checked without considering effective explicit dimensions
- confidence: sure

## Strict flattening ignores an empty sibling’s drag-open width
- where: src/split/limits.ts:118 (strictPane)
- scenario: Mount a 300px horizontal strip with an empty container and a normal pane. Use collapse({ to: 24, dragTo: 180 }) and set a drag that the empty container accepts. Split the normal pane horizontally with strict.rowSize equal to the viewport and an 80px minimum for each resulting pane. Admission uses the idle 24px width and commits. The live layout needs 180 + 80 + 80 = 340px, so the split exceeds the viewport during the drag.
- evidence: read
- severity: medium
- fix: src/split/limits.ts, src/split/fit.ts
- size: function
- cause: strict layout items discard the host’s drag context
- confidence: sure

## A two-axis split can report a width shortage when only height runs out
- where: src/split/fit.ts:123 (columnsPlacementShortfall)
- scenario: Split into two columns in a 220 × 100 slot with overflowMode set to scroll. The original pane has a width floor of 180px and a measured content height of 140px. Give new panes a 20px width floor. The columns fit at 180px and 40px, and the first inner strip runs past the bottom. The fallback assumes both columns need 180px and replaces the vertical shortage with a NoSpaceError reporting that 360px of width is needed.
- evidence: read
- severity: low
- fix: src/split/fit.ts
- size: function
- cause: fallback substitutes equal column widths for the actual layout
- confidence: sure

## Files read

src/split/apply.ts
src/split/config.ts
src/split/fit.ts
src/split/group.ts
src/split/limits.ts
src/split/locks.ts
src/split/mode.ts

<!-- done: 4 findings, files read: 7 -->
