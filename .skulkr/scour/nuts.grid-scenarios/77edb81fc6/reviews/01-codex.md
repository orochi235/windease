## Excel freezes the sheet headers while A1 and column A scroll away
- where: src/nuts/grid-scenarios/presets/excel.ts:30 (frozenSheet)
- scenario: Scroll the Excel preset past the first data row and the first data column. The corner, column-letter headers, and row-number headers stay in view, but A1 scrolls away on both axes. Freezing row 1 and column A should keep A1 on both axes, the remaining row 1 cells on y, and the remaining column A cells on x. The fixture adds one header track before each data axis and freezes only those header tracks.
- evidence: read
- severity: medium
- fix: src/layout/grid.exotic.test.ts, e2e/exotic-grid.spec.ts
- size: function
- cause: sheet headings used as frozen data tracks
- confidence: sure

## The space bar falls back to a generic panel name in both keyboard presets
- where: src/nuts/grid-scenarios/presets/keyboard.ts:43 (ANSI_60_ROWS)
- scenario: Inspect the accessible name of the space bar in either ANSI preset. The blank visual legend becomes an empty meta.title, so accessibleName supplies the tile's generic panel kind and sibling index. The key should have an accessible name identifying it as Space while retaining its blank keycap legend.
- evidence: read
- severity: low
- size: function
- cause: one field for both keycap legend and accessible name
- confidence: sure

## Dragging a Pixel icon to an empty cell loses the requested position
- where: src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)
- scenario: In Android Fragmented, move the Phone icon from the first cell to an empty cell in the last row. The page enables reorder without cell drops, so the host commits an order index and clears the source's explicit cell. Grid first-fit then fills the vacated first cell, leaving the icon where it started instead of where it was dropped.
- evidence: read
- severity: medium
- size: line
- cause: cell drops disabled on the explicitly positioned home screen
- confidence: sure

## The Pixel preset's clock widget has no resize gesture
- where: src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)
- scenario: Open Android Fragmented and try to shrink the placed 4×2 Clock widget by dragging a trailing edge. The description says placed widgets can be resized, but grid.layout emits no resize affordances without resizable enabled, so the widget's existing span cannot be changed.
- evidence: read
- severity: low
- size: line
- cause: home-screen config omits resizable
- confidence: sure

## Windows 8 tile order flows across rows despite the column-flow description
- where: src/nuts/grid-scenarios/presets/windows.ts:135 (WINDOWS_START_PRESETS)
- scenario: Open the Windows 8 Start preset. Desktop fills four columns across the top two rows. Internet Explorer goes immediately to its right because the packer searches across the first row before looking below Desktop. The advertised column flow would put Internet Explorer below Desktop, where its two-row span fits within the four-row screen. The row cap only changes which axis may grow.
- evidence: read
- severity: low
- size: design
- cause: fixed row count used as a substitute for column-major packing
- confidence: sure

## Dock icon palettes count the outer Dock group as an app
- where: src/nuts/grid-scenarios/presets/ios.ts:26 (IOS_CSS)
- scenario: Open iOS Dock. Phone is dock app 1 and should get the default gradient, but it gets the green gradient because its outer Dock group is child 2 of Springboard. The descendant selector matches both actual app wrappers and group wrappers. Launchpad uses the same selector pattern, making Finder orange because its outer Dock group is also child 2.
- evidence: read
- severity: low
- fix: src/nuts/grid-scenarios/presets/launchpad.ts
- size: line
- cause: icon-position selectors also match container ancestors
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
