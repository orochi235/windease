## Grid scenarios substitute a populated page when the selected assigned page is empty
- where: src/nuts/grid-scenarios/presets/index.ts:63 (presetGridScenarios)
- scenario: Pass a page-grid preset with mode 'assigned', pages: 3, saved state { page: 2 }, and all children on page 0. The pager displays the empty third page, but the scenario clamps to page 0 and includes its children.
- evidence: read
- severity: medium
- size: function
- cause: page count inferred from item channels
- confidence: sure

## Flowed grid scenarios drop the pager's pixel-fit constraint
- where: src/nuts/grid-scenarios/presets/index.ts:73 (presetGridScenarios)
- scenario: Add a 10,000px minimum height to the first Launchpad app and remove the inner fixed cell size. With the default inner overflow option, the flowed pager forces unplaced mode and puts that app alone on a page where it cannot render. The extracted scenario instead runs grid in squeeze mode, ignores the minimum and places the app, hiding the unplaced result the scenario is meant to exercise.
- evidence: read
- severity: medium
- size: line
- cause: inner options resolved without the grid strategy
- confidence: sure

## Dragging an app from the controlled Pixel page into the picker always appends it
- where: src/nuts/grid-scenarios/presets/pixel.ts:21 (pixelPageOrder)
- scenario: In android-full-by-count, drag app-1 to the picker before Weather. The picker accepts the insertion, but the page callback searches its own post-departure order for app-1, gets -1, and appends app-1 after Recorder. The callback receives the settled destination order in toOrder and should use its insertion position.
- evidence: read
- severity: medium
- size: line
- cause: source child order used for destination index
- confidence: sure

## Removing an app from the mixed Pixel page shifts the remaining icons into its cell
- where: src/nuts/grid-scenarios/presets/pixel.ts:178 (PIXEL_PRESETS)
- scenario: In android-full-by-cells, drag app-1 from the first free cell beside the 2×2 weather widget into the picker. App-2 and subsequent icons pack forward to fill the vacancy because only the widgets have explicit cells. The preset's home-screen model says each item stays at the cell where it was left, so app-1's cell should remain vacant.
- evidence: read
- severity: medium
- size: function
- cause: mixed page icons use auto-flow instead of saved cells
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
