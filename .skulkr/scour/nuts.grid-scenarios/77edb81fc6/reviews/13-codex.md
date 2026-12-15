## Flattening a paged grid ignores the preset's saved page
- where: src/nuts/grid-scenarios/presets/index.ts:62 (presetGridScenarios)
- scenario: Add a copy of the 40-app Launchpad preset to the exported GRID_PRESETS array with lp-page state set to { page: 1, inner: undefined } → layoutTree places apps 36–40, but the exported scenario contains apps 1–35. The flat scenario should exercise the page the preset opens on.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hard-coded page zero on the second layout pass
- confidence: sure

## Flattening a paged grid discards children the inner grid failed to place
- where: src/nuts/grid-scenarios/presets/index.ts:69 (presetGridScenarios)
- scenario: Register a page-grid preset through GRID_PRESETS with assigned mode and two panels assigned to page zero at the same explicit cell → the inner grid withholds the second panel, but the flat scenario contains only the first panel. Running the flat scenario against a grid therefore cannot detect the dropped panel even though both were inputs to the selected page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: using successful placements as the page membership list
- confidence: sure

## Grafana row headers can be resized until panels occupy the header row
- where: src/nuts/grid-scenarios/presets/grafana.ts:60 (GRAFANA_PRESETS)
- scenario: In Node Exporter Full, drag the right edge of the Quick CPU / Mem / Disk header left until it spans 18 columns → the header stops covering the row and compact-up can move CPU Cores or Uptime into the freed columns. The preset models full-width section headers while allowing the monitoring panels beneath them to resize.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dashboard-wide resize enabled without a resize lock on section headers
- confidence: likely

## The two sides of the keyboard expose identical accessible names for modifier keys
- where: src/nuts/grid-scenarios/presets/keyboard.ts:67 (keyboard)
- scenario: Navigate either ANSI keyboard preset with a screen reader → both Shift keys announce as Shift, and the left and right Control, Windows, and Alt keys also announce identical names. Each side should have a distinct accessible name while keeping the short printed legend.
- evidence: read
- severity: low
- fix:
- size: function
- cause: using the printed key legend as the accessible title
- confidence: sure

## Moving tiles into one Windows 10 group lets its tile grid spill below Start
- where: src/nuts/grid-scenarios/presets/windows.ts:22 (win10Start)
- scenario: In the six-column Start preset, drag the Explore tiles into Productivity → the destination has 73 cells of tiles and needs at least 13 rows, or 776 pixels at the preset's fixed track height and gap. The whole Start viewport is 560 pixels tall. The positioned tiles extend outside the group into the story content below instead of staying within a scrollable Start area.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-height tracks in growing groups without overflow containment
- confidence: sure

## Windows 8 tile colors make small white labels hard to read
- where: src/nuts/grid-scenarios/presets/windows.ts:83 (WIN8_CSS)
- scenario: Open the Windows 8.1 Start screen → tiles with the green and teal backgrounds inherit the story's white foreground for their 12px labels. White on #00a300 is about 3.3:1 and white on #00aba9 is about 2.9:1, below 4.5:1 for normal text.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bright tile fills paired with inherited white text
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
<!-- done: 6 findings, files read: 12 -->
