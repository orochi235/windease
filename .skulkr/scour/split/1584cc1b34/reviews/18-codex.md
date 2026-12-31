## Strict flattening substitutes strip sizing for a registered row's sizing
- where: src/split/fit.ts:491 (flattenShortfall)
- scenario: Register a horizontal row strategy that divides the width evenly and has no gap option. Draw a single pane at 200×100, then split it with strict.size equal to its rect, a 50px width floor, and no rowSize. If the registered row's open config contains a 150px gap key left over from a previous strategy, admission simulates the slot with the built-in strip and requires 250px. The active renderer draws both panes at 100px each.
- evidence: read
- severity: medium
- size: function
- cause: built-in slot simulation runs for registered strategies
- confidence: sure

## A departure hook can leave a non-strict split missing its original pane
- where: src/split/apply.ts:123 (applyWrap)
- scenario: Use the depart hook from the strict split test that moves the departing target to the separate container after it enters its new wrapper. Call the same split without strict. The hook's move stands, and split shows the new pane and commits a wrapper containing only that pane. The original target should remain inside the wrapper or the split should roll back.
- evidence: read
- severity: medium
- size: function
- cause: wrap omits final membership validation
- confidence: sure

## A strict wrap can fit the old rect while its replacement is drawn smaller
- where: src/split/fit.ts:425 (assertSplitFits)
- scenario: Use a registered parent layout that draws panels 240px wide and groups 100px wide, and record its viewport. Strictly split a drawn panel into a horizontal group with two 75px width floors. The holder still places the wrapper, so assertReplacementDrawn passes. The inner strip is judged at the old 240px width and the split commits. At the wrapper's actual 100px width, the inner strip needs 150px and extends past its slot. This uses a placed, open wrapper.
- evidence: read
- severity: medium
- size: function
- cause: measured replacement rect used only for presence
- confidence: sure

## A strict two-axis split budgets its columns using mounted measurements
- where: src/split/fit.ts:155 (columnsPlacementShortfall)
- scenario: Split a pane whose nested strategy derives its minimum height from a content-sized child, as in the strict split tests for derived limits. Let the content measure 180px in the mounted host and pass 80px in strict.naturalSizes, a 40px new-pane height floor, a tall-enough width, and a 150px slot height. In the first vertical column the supplied floor and the new pane need 120px. The outer check constructs the column item without strictNatural, so its derived height uses the mounted measurement, requires 220px, and rejects before the inner check can use the supplied measurement.
- evidence: read
- severity: medium
- size: line
- cause: strict measurement reader omitted from column items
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
