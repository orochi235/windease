## Grid scenario extraction selects an occupied page when the active assigned page is empty
- where: src/nuts/grid-scenarios/presets/index.ts:63 (presetGridScenarios)
- scenario: Use the documented assigned-page mode with three configured pages, one item on page 0, and saved page 2. The pager shows an empty page 2, but item channels only mention page 0, so extraction clamps the saved page to 0 and tests the wrong items.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: last page inferred from occupied pages
- confidence: sure

## Flowed grid scenarios lose the pager's bounded overflow mode
- where: src/nuts/grid-scenarios/presets/index.ts:73 (presetGridScenarios)
- scenario: Give the Launchpad page a grid row taller than the page body, with no explicit inner overflow mode. The pager forces unplaced mode and leaves the first icon unplaced on its singleton page. The extracted scenario lays out that icon in default squeeze mode, so the invariant run misses the unplaced result.
- evidence: read
- severity: medium
- size: line
- cause: innerOptions called without the wrapped strategy
- confidence: sure

## Dragging a Pixel app out of the controlled home screen appends it to the destination
- where: src/nuts/grid-scenarios/presets/pixel.ts:21 (pixelPageOrder)
- scenario: In android-full-by-count, drag app-1 from the home screen to the insert position before Weather in the picker. The controlled source callback receives the home-screen order without app-1 and the trial's destination order in toOrder. Looking up app-1 in the home-screen order returns -1, so the callback appends it after Recorder instead of inserting it before Weather.
- evidence: read
- severity: medium
- size: line
- cause: destination index read from the source order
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
