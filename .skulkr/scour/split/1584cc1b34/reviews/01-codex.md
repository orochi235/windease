## A strict flatten can make an existing pane disappear in an unplaced row
- where: src/split/fit.ts:238 (rowFlattenShortfall)
- scenario: A 300px strip uses `overflowMode: 'unplaced'` and displays A with a 100px minimum followed by B with a 150px minimum. Split A with `strict.rowSize` set to the row's viewport and a 100px minimum for the new pane. The row admits A and the new pane, then withholds B because only 100px remain. The strict split succeeds even though the whole row no longer fits.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: admission discards the layout's result for existing siblings
- confidence: sure

## Reconfiguring a grid deletes a compatible capacity setting
- where: src/split/config.ts:30 (reconfiguredGridPatch)
- scenario: A root grid uses `{ cols: 2, maxCols: 4 }`. Split the root with `direction: 'grid'` and `config: { maxItems: 8 }`. The split deletes `maxCols` even though explicit `cols` makes that cap inactive and compatible with `maxItems`. If the host later clears `cols` and `maxItems` to return to an auto-balanced grid, the four-column cap has been lost. In the reverse case, adding `maxCols` to a grid with explicit `cols` deletes the still-active `maxItems`, allowing children past the old limit immediately.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: cap conflicts are inferred from key presence without resolving explicit dimensions
- confidence: sure

## A strict split can refuse a collapsed pane whose actual extent satisfies the requested floor
- where: src/split/limits.ts:27 (checkedFloor)
- scenario: An empty container in a vertical strip has `maxSize.h: 40` and a collapse policy that holds it at 80px. Split it vertically in a roomy row with `strict.minSize.h: 60`. The precheck throws with 40px available. Strip layout uses the policy's 80px extent ahead of the pane's cap, so both panes can satisfy 60px.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: precheck compares a collapsed pane's floor with an inactive cap
- confidence: sure

## A strict split can admit a nested pane below its new derived minimum
- where: src/split/limits.ts:121 (strictPane)
- scenario: An x-strip root contains an x-strip group with a 200px-minimum empty container and a 20px-minimum ordinary pane. A collapse policy holds the empty container at 0px while the root is an x-strip and opens it when the root switches to a y-strip. Strictly split the root in y with a 150px-wide viewport and enough height. The group now requires 220px of width, but admission substitutes its cached pre-split 20px floor into the final layout and accepts. The inner row overflows its 150px slot.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: cached pre-split limits override the final tree's derived floor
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
