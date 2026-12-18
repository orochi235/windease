## Assigned page extraction substitutes an occupied page for a selected empty page
- where: src/nuts/grid-scenarios/presets/index.ts:63 (presetGridScenarios)
- scenario: Supply a page-grid preset with mode 'assigned', pages: 2, page state { page: 1 }, and all icons on page 0. The pager shows an empty second page, but its channels contain only page-0 members, so extraction clamps the index to zero and feeds those icons to the grid tests. The scenario should contain no items.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: page count inferred from item channels omits trailing empty pages
- confidence: sure

## A Pixel icon dropped into the picker ignores the requested insertion point
- where: src/nuts/grid-scenarios/presets/pixel.ts:21 (pixelPageOrder)
- scenario: In android-full-by-count, drag app-1 from the home screen into the picker before its Recorder tile. The controlled source receives its own new order with app-1 removed and the picker's proposed order in change.toOrder. Looking up app-1 in the source order yields -1, so the callback appends it after Recorder even when the preview put it before Recorder.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cross-parent insertion index taken from the order of the controlled source
- confidence: sure

## A grid inside a stack cannot be extracted as a grid scenario
- where: src/nuts/grid-scenarios/presets/index.ts:53 (presetGridScenarios)
- scenario: Supply a Preset with a stack root and an active grid tab. gridContainerIds finds the tab, but presetGridScenarios throws "layoutTree: no strategy registered as stack" before it can measure the tab. The tab should yield a scenario at the stack body's extent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: tree traversal uses the grid fixture registry instead of including the standard ancestor strategies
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
