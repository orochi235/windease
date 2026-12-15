## Grafana's collapse chevrons have no action
- where: src/nuts/grid-scenarios/presets/grafana.ts:19 (GRAFANA_CSS)
- scenario: Open the Node Exporter preset and click the down chevron on “Quick CPU / Mem / Disk”. The chevron is generated on an ordinary draggable tile, and the panels are sibling tiles with no collapse wiring. The row stays expanded even though the preset describes collapsible row headers.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticGrid.stories.tsx
- size: design
- cause: collapse indicator without a collapse control or row membership
- confidence: sure

## Excel's row-number gutter renders internal reference names as labels
- where: src/nuts/grid-scenarios/presets/excel.ts:35 (frozenSheet)
- scenario: Open the frozen-panes sheet and read its first row heading. The tile draws `row1` instead of `1` because the same reference string supplies both the ID suffix and the visible title. Longer labels such as `row29` can also truncate in the 32px row-number track.
- evidence: read
- severity: low
- fix:
- size: line
- cause: internal row references reused as display labels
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

