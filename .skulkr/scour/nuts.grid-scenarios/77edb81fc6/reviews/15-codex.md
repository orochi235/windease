## Reordering Dock apps leaves the visible icons in the same order
- where: src/nuts/grid-scenarios/presets/ios.ts:26 (IOS_CSS)
- scenario: Drag Safari before Phone in the iOS Dock. The drop changes child order, but the same white, green, and blue icons still appear in the same slots. The labels are hidden and the icon colors come from sibling position, so neither icon visually follows its app. Finder and Safari behave the same way in the Launchpad Dock.
- evidence: read
- severity: low
- fix: src/nuts/grid-scenarios/presets/launchpad.ts
- size: function
- cause: icon appearance keyed by sibling position
- confidence: sure

## The full-by-cells Pixel page accepts icon reorders that leave the icon in place
- where: src/nuts/grid-scenarios/presets/pixel.ts:159 (PIXEL_PRESETS)
- scenario: In android-full-by-cells, drag app-1 onto app-2. The target cell is occupied, so the same-parent drag falls back to inserting in child order. The reorder clears app-1's cell, but the grid reserves the other 19 cells first and flows app-1 back into its old cell. An accepted reorder should change the icon's position while keeping the widget footprints and the page's 20-cell capacity.
- evidence: read
- severity: medium
- size: function
- cause: all movable icons reserve explicit cells
- confidence: sure

## Paged scenario extraction removes unplaced items before the grid can be tested
- where: src/nuts/grid-scenarios/presets/index.ts:69 (presetGridScenarios)
- scenario: Use the Launchpad preset data with a five-row tile first and an 800px-tall viewport. The flowed wrapper assigns the oversized tile to page zero by itself, and its inner grid reports it unplaced because five fixed rows cannot fit. The extracted page-zero scenario instead has no items because it uses the placement map as the page membership list. The standalone grid scenario should retain the tile and report it unplaced on replay.
- evidence: read
- severity: low
- size: line
- cause: filtering page membership by successful placement
- confidence: sure

## A Grafana title drag can shrink a panel at the right edge
- where: src/nuts/grid-scenarios/presets/grafana.ts:51 (GRAFANA_PRESETS)
- scenario: Drag CPU Busy by its title into the last column of the dashboard. Displacement accepts the destination and the grid clamps the panel's declared three-column span to one column at its new cell. Moving by the title should preserve the three-column width by choosing a fitting position or refusing that destination.
- evidence: read
- severity: medium
- size: function
- cause: displacing cell drops permit clipping at the right edge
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
