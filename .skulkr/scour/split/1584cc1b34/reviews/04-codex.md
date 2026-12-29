## Strict flatten can leave an existing sibling below its floor with rowSize
- where: src/split/fit.ts:238 (rowFlattenShortfall)
- scenario: In a filled 400×100 horizontal strip with center cross alignment, give the first of two equal panes aspect 2 and a height floor of 90. It starts 200×100. Strictly split the second horizontally with rowSize 400×100 and no new minimum. The first pane falls to about 133×67, but the split commits. The rowSize contract judges the whole resulting row, so the first pane's shortfall should refuse the split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full-row layout narrowed to the split panes before checking floors
- confidence: sure

## Strict split can write a cross-axis minimum above the existing pane's maximum
- where: src/split/limits.ts:149 (strictLimits)
- scenario: Wrap a pane in a horizontal strip with strict.minSize 40×100 and a roomy 400×200 slot. If the original pane has maxSize.h of 80, admission still succeeds and persists minSize.h of 100. The strip stretches its cross axis and the geometry check sees 200px, but the strict floor contradicts the pane's maximum and should be refused. Grid skips the initial maximum check on both axes and can likewise approve a minimum above a maximum when its cells happen to be large enough.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: maximum checks limited to the strip main axis or omitted for grid
- confidence: sure

## Switching to a grid item cap discards inactive track caps
- where: src/split/config.ts:30 (reconfiguredGridPatch)
- scenario: Reconfigure a grid root whose config has cols: 3 and maxCols: 4 with a split that supplies maxItems: 8. Grid allows maxCols alongside maxItems while explicit cols is set. The split deletes maxCols anyway, silently losing the retained setting when the host later removes cols and maxItems to return to auto sizing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited caps cleared without checking whether their dimensions are explicit
- confidence: sure

## Strict flatten runs the built-in strip layout for custom row strategies
- where: src/split/fit.ts:238 (rowFlattenShortfall)
- scenario: A registered horizontal strategy declares arranges: 'row' and lays out a strip in the viewport after reserving a 100px leading toolbar. In a 400px viewport two panes start at 150px each. Split the second with rowSize 400×100 and a 120px width floor. The built-in strip simulation fits three panes, but the installed strategy has only 300px and either draws below the requested floors or extends past its area.
- evidence: read
- severity: medium
- fix: src/split/mode.ts, src/split/limits.ts
- size: design
- cause: arrangement classification used as a substitute for the installed layout
- confidence: sure

## Strict flatten misses a pane withheld by a headless row
- where: src/split/fit.ts:303 (flattenShortfall)
- scenario: Lay out a 200px strip in unplaced mode, with 100px panes a and b shown and c hidden. Save b's slot, then hide b and show c, and pin a and c. Draw again via runStrategyForContainer. Strictly split hidden b using its last 100px slot and a 50px floor, without rowSize. The local slot simulation fits the new pane, but the pinned panes already consume the whole row. A ContainerHost with the same viewport refuses the split, while the headless rendering path commits it and the new pane is unplaced.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: full-row capacity check reads only the attached host and skips the recorded headless viewport
- confidence: sure

## Files read

src/split/apply.ts
src/split/config.ts
src/split/fit.ts
src/split/group.ts
src/split/limits.ts
src/split/locks.ts
src/split/mode.ts

<!-- done: 5 findings, files read: 7 -->
