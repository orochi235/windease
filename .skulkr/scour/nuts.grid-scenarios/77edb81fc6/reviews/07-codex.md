## Grafana shows a collapse chevron on rows that cannot collapse
- where: src/nuts/grid-scenarios/presets/grafana.ts:19 (GRAFANA_CSS)
- scenario: In Node Exporter Full, click the chevron next to Quick CPU / Mem / Disk or Basic CPU / Mem / Net / Disk → the panels stay visible. The preset describes collapsible rows, but both headers are ordinary panel leaves and the chevron is generated CSS content with no action.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticGrid.stories.tsx (if retaining the collapse control)
- size: function
- cause: decorative chevron implies an absent action
- confidence: sure

## The ANSI keyboard's blank spacebar still shows a caption
- where: src/nuts/grid-scenarios/presets/keyboard.ts:69 (keyboard)
- scenario: Open either ANSI 60% preset → Space has an empty legend, but its span makes the grid story print “Requested 25×1” or “Requested 6.25×1” on the key. The configured empty legend should leave the spacebar visually blank.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preset CSS leaves the span caption visible on the spacebar
- confidence: sure

## The Excel preset prints internal IDs in the row-number column
- where: src/nuts/grid-scenarios/presets/excel.ts:35 (frozenSheet)
- scenario: Scroll the frozen sheet to row 12 → its heading is labeled “row12” in the 32px row-number track. It should show “12”, which fits the track and identifies the row without exposing the internal ID prefix.
- evidence: read
- severity: low
- fix:
- size: line
- cause: one string supplies both the ID suffix and visible label
- confidence: sure

## Windows 11 Snap titles render white on a light title bar
- where: src/nuts/grid-scenarios/presets/windows.ts:88 (WIN11_SNAP_CSS)
- scenario: Open the tall-left Snap preset → the Edge, Terminal and Explorer titles retain the story's white foreground on the preset's #f3f3f3 title bars. The titles should have a contrasting foreground, especially because they double as drag handles.
- evidence: read
- severity: low
- fix:
- size: line
- cause: title-bar background override leaves the default white foreground
- confidence: sure

## Launchpad renders page icons at 80px where the preset specifies 96px
- where: src/nuts/grid-scenarios/presets/launchpad.ts:77 (LAUNCHPAD_CSS)
- scenario: Open Launchpad at its designed 1440×900 viewport → each 112×124 page cell draws an 80×80 icon, despite the cell being specified for a 96px icon over its label. The page icon size should match the preset's documented geometry.
- evidence: read
- severity: low
- fix:
- size: line
- cause: icon CSS dimensions disagree with the documented cell design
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
