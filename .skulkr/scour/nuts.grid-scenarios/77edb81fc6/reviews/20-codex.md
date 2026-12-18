## Flowed page scenarios drop the pager's bounded overflow mode
- where: src/nuts/grid-scenarios/presets/index.ts:73 (presetGridScenarios)
- scenario: Give the Launchpad viewport a shorter height so that only four of its five fixed-height rows fit. The pager supplies overflowMode 'unplaced' and splits the apps at four rows. The extracted grid receives the raw inner config, so its standalone layout uses the default overflow mode and can disagree with the pager about which rows fit. With a viewport too short for even one row, the pager reports its singleton as unplaced while the extracted grid can place it.
- evidence: read
- severity: medium
- fix: src/nuts/grid-scenarios/presets/index.ts
- size: line
- cause: omitted wrapped strategy when deriving inner options
- confidence: sure

## Extracting an empty assigned page returns another page's items
- where: src/nuts/grid-scenarios/presets/index.ts:68 (presetGridScenarios)
- scenario: Define a page-grid with three assigned pages, all children assigned to page 0, and saved state { page: 2 }. The pager shows an empty page 2. Extraction clamps the saved page to the highest page in child channels (0) and returns all of page 0's children instead of an empty scenario.
- evidence: read
- severity: medium
- fix: src/nuts/grid-scenarios/presets/index.ts
- size: function
- cause: child channels omit trailing empty pages
- confidence: sure

## Leaving the controlled Pixel page loses the destination insertion index
- where: src/nuts/grid-scenarios/presets/pixel.ts:21 (pixelPageOrder)
- scenario: In android-full-by-count, drag app-1 to the insertion seam before the Weather widget in the picker. The drag engine trials an insertion before Weather and supplies that destination order in change.toOrder. Since only the source page is controlled, the callback's first argument is the settled source order, which no longer contains app-1. The handler passes undefined as the insertion index and appends app-1 after Recorder instead.
- evidence: read
- severity: medium
- fix: src/nuts/grid-scenarios/presets/pixel.ts
- size: line
- cause: cross-parent callback reads source order instead of destination order
- confidence: sure

## A grid inside a stack cannot be extracted from a preset
- where: src/nuts/grid-scenarios/presets/index.ts:53 (presetGridScenarios)
- scenario: Pass a preset whose root is a built-in stack with a grid on its active tab. gridContainerIds lists that grid. presetGridScenarios throws “layoutTree: no strategy registered as stack” before reaching it because extraction replaces the tree strategy registry with a registry containing only grid, page-grid and strip.
- evidence: read
- severity: low
- fix: src/nuts/grid-scenarios/presets/index.ts
- size: line
- cause: extraction registry omits supported ancestor strategies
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

<!-- done: 4 findings, files read: 12 -->
