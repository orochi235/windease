## Strict wrap can commit a group the parent strategy never places
- where: src/split/fit.ts:240 (assertSplitFits)
- scenario: A custom parent layout places children of kind panel and omits groups. Draw a 300×200 panel and strictly split it vertically into two 100×50-minimum panes. The parent host includes the replacement group in its inputs, so assertDrawn passes and the inner strip fits the old 300×200 slot. The split commits even though the parent gives the replacement no slot and neither pane is drawn.
- evidence: read
- severity: medium
- fix: src/split/limits.ts
- size: function
- cause: input membership used as proof of placement
- confidence: sure

## Slot-only strict flatten can commit a pane the row strategy always omits
- where: src/split/fit.ts:314 (flattenShortfall)
- scenario: Use the lanes strategy from src/split.strict.test.ts, which only places items with placement.lane. Draw the row, then split its lane-marked pane with enough space for two panes and supply strict.size without the optional rowSize. Admission simulates a plain strip and skips actual placement because overflowMode is unset. The new pane has no lane and never appears.
- evidence: read
- severity: medium
- fix: src/split/row.ts
- size: function
- cause: strategy placement check gated on one overflow mode
- confidence: sure

## Changing grid dimensions can activate a carried cap that makes the grid unrenderable
- where: src/split/config.ts:41 (reconfiguredGridPatch)
- scenario: Split a root whose grid config is { cols: 2, maxCols: 4, maxItems: 8 } and pass config: { cols: undefined } to return to automatic columns. The original config is valid because explicit columns suppress maxCols. Clearing cols activates maxCols, but the patch keeps both caps because neither was supplied on this call. A strict split throws invalid-grid-config and a non-strict split commits a grid that throws when laid out.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cap reconciliation misses conflicts activated by dimension changes
- confidence: sure

## Strict flatten overlooks a previously drawn sibling removed by the host filter
- where: src/split/row.ts:85 (rowFlattenShortfall)
- scenario: A host includes its auxiliary pane only while the row has two children. Split the other pane with strict.rowSize and enough space for the two split panes. Before the split the auxiliary pane is drawn. After the split the host excludes it from the items, so the sibling check never visits it and commits. The documented rowSize check should refuse a split that pushes a drawn sibling out.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sibling retention computed from post-split inputs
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
