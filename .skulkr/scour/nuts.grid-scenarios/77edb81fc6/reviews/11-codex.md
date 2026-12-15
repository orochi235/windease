## Launchpad leaves all spare vertical space below its app rows

- where: src/nuts/grid-scenarios/presets/launchpad.ts:39 (launchpad)
- scenario: Open the 35-app Launchpad preset at its 1440×900 viewport. The page distributes spare width around its fixed-size cells, but the five app rows start at the top padding and keep the base 16px gaps, leaving the full vertical remainder beneath the last row. The preset describes evenly spaced fixed cells across the available page. The grid supports the same distribution on the row axis through `align`.
- evidence: read
- severity: low
- fix: src/nuts/grid-scenarios/presets/launchpad.ts
- size: line
- cause: row alignment omitted
- confidence: sure

## Grid scenario extraction discards a preset's saved page selection

- where: src/nuts/grid-scenarios/presets/index.ts:60 (presetGridScenarios)
- scenario: Set `lp-page.state` to `{ page: 1 }` in the exported 40-app preset, using the same page state the story produces when the user clicks Page 2. The preset store and `layoutTree` show apps 36–40. The extractor reruns the wrapper with page 0 and gives the flat scenario apps 1–35. The extracted grid should correspond to the page the preset lays out, with page 0 as the default for presets without a saved selection.
- evidence: read
- severity: low
- fix: src/nuts/grid-scenarios/presets/index.ts
- size: line
- cause: hard-coded page index discards persisted state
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

<!-- done: 2 findings, files read: 12 -->
