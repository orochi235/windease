## Launchpad grid extraction can hide a first-page placement failure
- where: src/nuts/grid-scenarios/presets/index.ts:69 (presetGridScenarios)
- scenario: The exotic grid suite uses these scenarios to detect children lost by layout. If a grid regression leaves the first Launchpad icon unplaced even by itself, flowed paging still assigns that icon to page 0, but the extractor emits an empty scenario because the icon has no rect. The generic invariants then run without the child that failed. The first-page input should include every item assigned to that page, irrespective of placement success.
- evidence: read
- severity: low
- fix:
- size: line
- cause: page membership inferred from successful placements
- confidence: sure

## Windows 10 Start accepts more rows than its group can display
- where: src/nuts/grid-scenarios/presets/windows.ts:19 (win10Start)
- scenario: In win10-start-6, drag the Explore tiles into Productivity. Both groups allow transfers and Productivity has no row cap. The combined 73 cells need at least 13 six-column rows, or 776px with the fixed row height and gaps. The root is only 560px tall and the nested group has no scrolling viewport. Tiles extend past the group and its drop target into the content below the demo, instead of remaining reachable inside a scrollable group or being refused when the group is full.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticGrid.stories.tsx, src/react/stories/exotic-grid.css
- size: function
- cause: fixed-height demo with unbounded tile rows
- confidence: sure

## Windows 8 Start tiles have no resize interaction
- where: src/nuts/grid-scenarios/presets/windows.ts:142 (WINDOWS_START_PRESETS)
- scenario: Open win8-start-screen and try to resize Desktop from a 4×2 tile. The preset describes resizing tiles, but the grid only enables reordering. It produces no resize handles and the stock tile chrome has no size menu, so there is no way to exercise the size changes in the demo.
- evidence: read
- severity: low
- fix:
- size: line
- cause: resize affordances omitted from grid config
- confidence: sure

## Files read

src/nuts/grid-scenarios/index.ts
src/nuts/grid-scenarios/pathological.ts
src/nuts/grid-scenarios/presets/excel.ts
src/nuts/grid-scenarios/presets/grafana.ts
src/nuts/grid-scenarios/presets/index.ts
src/nuts/grid-scenarios/presets/ios.ts
src/nuts/grid-scenarios/presets/keyboard.ts
src/nuts/grid-scenarios/presets/launchpad.ts
src/nuts/grid-scenarios/presets/nodes.ts
src/nuts/grid-scenarios/presets/periodic-table.ts
src/nuts/grid-scenarios/presets/pixel.ts
src/nuts/grid-scenarios/presets/windows.ts

<!-- done: 3 findings, files read: 12 -->
