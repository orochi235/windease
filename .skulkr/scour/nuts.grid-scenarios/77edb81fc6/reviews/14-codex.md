## The Periodic table story cannot perform the README's cell-drop example
- where: src/nuts/grid-scenarios/presets/periodic-table.ts:54 (periodicTable)
- scenario: Follow the README's pointer to the Periodic table story and try dragging a tile into a gap in the main table → the grid only configures its dimensions and gap. Its tiles are not drag sources and its target does not opt into cell drops, so the example cannot write a new placement.cell.
- evidence: read
- severity: medium
- size: line
- cause: missing reorder and cell-drop configuration
- confidence: sure

## Grid scenario extraction ignores the preset's selected page
- where: src/nuts/grid-scenarios/presets/index.ts:62 (presetGridScenarios)
- scenario: Set the exported launchpad-overflow preset's lp-page state to { page: 1 } and call presetGridScenarios() → layoutTree shows apps 36–40 on the selected page, but the returned scenario contains apps 1–35 from page zero. The flat scenario should represent the page that the preset lays out.
- evidence: read
- severity: low
- size: line
- cause: hard-coded page zero
- confidence: sure

## Grid scenario extraction discards inputs that the shown page cannot place
- where: src/nuts/grid-scenarios/presets/index.ts:69 (presetGridScenarios)
- scenario: Add a preset using the exported GRID_PRESETS array with an assigned page-grid, two children on page zero, and both children explicitly at cell (0,0) → the page has two inputs and reports one collision, but presetGridScenarios() returns only the placed child. Running the extracted inner grid therefore cannot report the collision it is meant to exercise. The page strategy exposes page membership for both children in its page channel.
- evidence: read
- severity: medium
- size: function
- cause: using placements as page membership
- confidence: sure

## Dragging a Grafana panel near the right edge silently narrows it
- where: src/nuts/grid-scenarios/presets/grafana.ts:51 (GRAFANA_PRESETS)
- scenario: Drag the three-column Pressure panel by its title into column 23 of the 24-column dashboard → the cell drop accepts and the compacting grid draws it only one column wide, even though the gesture only moved it and its span still asks for three columns. The title drag should refuse a position that cannot hold the existing width or land the panel at the last column that can.
- evidence: read
- severity: medium
- size: line
- cause: displacing drops allow edge clipping
- confidence: sure

## The full-by-count Pixel preset shifts untouched icons when one leaves
- where: src/nuts/grid-scenarios/presets/pixel.ts:187 (PIXEL_PRESETS)
- scenario: Drag the first icon from android-full-by-count into the picker → all 19 remaining apps repack forward and the last cell becomes empty. The page's stated model is to keep icons where the user left them, so the first cell should be the vacancy. The other Pixel variants assign explicit cells and preserve those positions.
- evidence: read
- severity: medium
- size: line
- cause: initial icons use flow instead of explicit cells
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

<!-- done: 5 findings, files read: 12 -->
