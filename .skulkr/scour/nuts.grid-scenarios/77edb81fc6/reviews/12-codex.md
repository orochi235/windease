## Periodic-table elements listed individually miss their category colors
- where: src/nuts/grid-scenarios/presets/periodic-table.ts:81 (periodicTable)
- scenario: Opening the periodic table leaves single-symbol entries such as Li, C, Cl and He without their category classes because a bare symbol produces an undefined end, indexOf(undefined) returns -1, and the slice ends at 0. Each should get the color of its listed category.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing singleton range endpoint
- confidence: sure

## Pixel app icons can grow into multi-cell tiles
- where: src/nuts/grid-scenarios/presets/pixel.ts:71 (pixelHome)
- scenario: In Android Fragmented, drag the top-left app icon into the empty bottom-left cell, then drag its right resize seam one column to the right. Grid resizing applies to all unlocked children, so the app now takes two cells. The preset describes apps as single-cell icons and widgets as the items that can span and resize.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: resize enabled without locking app spans
- confidence: sure

## Grafana row headers can be resized out of their full-width bands
- where: src/nuts/grid-scenarios/presets/grafana.ts:60 (GRAFANA_PRESETS)
- scenario: Drag the right resize seam of Quick CPU / Mem / Disk left by one column. The row header is an ordinary unlocked panel, so grid writes a 23-column span and leaves a hole in the full-width row. The heading should continue to divide the full dashboard width while the graph panels remain resizable.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: row header receives panel resize behavior
- confidence: sure

## Moving a wide Start tile to Productivity overflows its group
- where: src/nuts/grid-scenarios/presets/windows.ts:22 (win10Start)
- scenario: In the six-column Start preset, drag Edge from Explore into Productivity. The destination starts with 48 cells of tiles and accepts Edge's eight more, requiring at least ten rows. With 56px rows and 4px gaps, that needs at least 596px in a group whose allocated height is 536px before its heading. Fixed heights are honored even in squeeze mode, and the story provides no Start scroller, so the accepted layout extends outside its group. The destination needs to keep accepted tiles within a usable region.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticGrid.stories.tsx, src/react/stories/exotic-grid.css
- size: design
- cause: fixed-height rows with unrestricted growth and no scroll region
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
