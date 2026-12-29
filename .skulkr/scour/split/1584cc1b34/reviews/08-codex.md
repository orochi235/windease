## Removing an explicit grid dimension can leave a grid with mutually exclusive caps
- where: src/split/config.ts:40 (reconfiguredGridPatch)
- scenario: A root grid has `{ cols: 2, maxCols: 4, maxItems: 8 }`, a valid combination because its explicit columns suppress `maxCols`. Split the root into a grid with `config: { cols: undefined }` to return to automatic columns. The patch activates the old column cap but keeps both caps. A strict split throws an invalid-grid-config error, and a non-strict split commits a grid whose layout throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cap reconciliation ignores conflicts activated by changing dimensions
- confidence: sure

## Strict flatten charges strip padding to floating siblings
- where: src/split/row.ts:100 (rowFlattenShortfall)
- scenario: Use a 400px-wide `floatingStrategy(stripStrategy)` container with zero floating inset and an inner strip with 10px padding. A floating sibling snapped to the right edge ends at x=400. Split one of the tiled panes horizontally with `strict.rowSize` and floors that fit the inner row. The fit check uses the floater's right edge as the row end and adds 10px of strip padding to it, rejecting a split whose tiled panes all fit.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: wrapper placements are counted as strip placements
- confidence: sure

## Strict flatten can lose a previously drawn sibling filtered out after the split
- where: src/split/row.ts:85 (rowFlattenShortfall)
- scenario: A ContainerHost uses an includeChild filter that shows an empty-state pane until a real pane with a known ID is added. The original pane and the new pane both pass the filter. A strict flatten with rowSize that creates that ID removes the previously drawn empty-state sibling from after.items. The check accepts even though a sibling with a placement before the split has no placement afterward.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sibling preservation starts from the post-split filtered input
- confidence: sure

## Strict flatten can commit a pane its mounted row never places
- where: src/split/fit.ts:314 (flattenShortfall)
- scenario: Mount the custom row from the strict split tests that passes only items with `placement.lane` to its strip. The target has a lane and a real drawn slot. Call strict split with the measured slot size and omit the optional rowSize. The new pane has no lane. The synthetic strip places it and the actual row check is skipped because overflowMode is not `unplaced`, so the split succeeds and the new pane never renders. Supplying rowSize makes the same split correctly fail.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: actual placement check depends on a built-in overflow option
- confidence: sure

## Strict root reconfiguration can validate against a different strategy than the host renders
- where: src/split/fit.ts:253 (assertSplitFits)
- scenario: A mounted root's registry maps `strip` to a custom row that reserves 100px for a toolbar, like the custom row in the strict flatten tests. Reconfigure the root by splitting horizontally in a 300px viewport with two 120px pane floors. Admission runs the built-in strip over all 300px and succeeds. The mounted strategy has only 200px for the panes, so they overflow or fall below the required floors.
- evidence: read
- severity: medium
- fix: src/split/limits.ts
- size: function
- cause: root admission bypasses the active strategy registry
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

<!-- done: 5 findings, files read: 8 -->
