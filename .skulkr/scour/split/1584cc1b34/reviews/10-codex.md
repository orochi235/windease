## Setting columns can leave a reconfigured grid with incompatible capacity limits
- where: src/split/config.ts:38 (reconfiguredGridPatch)
- scenario: Start with a root grid configured with { rows: 2, maxRows: 4, maxItems: 8 }. The explicit row count makes maxRows inactive, so the config is valid. Reconfigure it with a grid split specifying cols: 2. Grid ignores rows when cols is explicit, which activates the carried maxRows. The helper keeps both carried caps because neither was supplied by the split. An unchecked split commits a grid that throws invalid-grid-config on layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cap cleanup misses caps activated indirectly by a dimension change
- confidence: sure

## A strict flatten can reject a row that can keep all its drawn panes
- where: src/split/fit.ts:289 (flattenShortfall)
- scenario: A 300px strip has maxItems: 2, overflowMode: 'unplaced', fill: true, and no gap. Its first child fits, its second has a 400px minimum and is withheld, and a third is already withheld by the count cap. Strict-split the first child with rowSize and a 100px floor, inserting the new pane immediately after it. Both split panes would fit and neither previously withheld sibling would lose a slot. The upfront count check rejects all four children against the two-slot cap before comparing the actual before and after placements.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: total candidate count bypasses the before-and-after placement check
- confidence: sure

## A floating pane's existing overflow prevents a strict split of the tiled row
- where: src/split/row.ts:100 (rowFlattenShortfall)
- scenario: In a 400px container running floatingStrategy(stripStrategy), a floating palette has a preferred width of 600px and a tiled pane fills the 400px row underneath. Strict-split the tiled pane with rowSize and a 100px floor. The tiled row can draw both panes at 200px and the palette keeps its existing rect. The check counts the palette's trailing edge and the combined layout overflow against the inner strip, so it throws no-space.
- evidence: read
- severity: medium
- fix: src/split/fit.ts
- size: function
- cause: wrapper-level geometry is used as the tiled row's extent
- confidence: sure

## Strict reconfiguration checks built-in geometry even when the host draws a different strategy
- where: src/split/fit.ts:257 (assertSplitFits)
- scenario: A host registers a strip strategy under 'strip' that reserves 100px for a toolbar before laying out panes. Strict-split its empty root horizontally into three at a viewport width of 300px, supplying two new pane IDs and a 125px minimum width. The built-in strip used for admission gives each new pane 150px and admits the split. The host has only 200px for both panes, so it cannot meet their floors within the viewport. A flatten with rowSize already checks the registered strategy, so changing to root reconfiguration changes which geometry admission trusts.
- evidence: read
- severity: medium
- fix: src/split/row.ts, src/split/limits.ts
- size: function
- cause: admission bypasses strategy resolution for new and reconfigured containers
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
