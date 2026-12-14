## Pixel home-screen drags discard the selected cell
- where: src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)
- scenario: In android-fragmented, drag app-1 from column 0, row 0 into the open bottom-right cell. The page enables reorder without cell drops, so the move clears the app's cell and the grid flows it into the first unreserved cell, its original slot. The app should stay in the cell the user chose.
- evidence: read
- severity: medium
- size: function
- cause: flow reorder configured for a cell-addressed workspace
- confidence: sure

## Excel freezes the sheet labels instead of freezing row 1 and column A
- where: src/nuts/grid-scenarios/presets/excel.ts:31 (frozenSheet)
- scenario: Scroll down and right in excel-frozen-panes. Cell A1 and the rest of data row 1 and data column A scroll offscreen. Only the column letters and row numbers are sticky, so the advertised frozen data row and column are absent.
- evidence: read
- severity: medium
- fix: src/layout/grid.exotic.test.ts, e2e/exotic-grid.spec.ts
- size: function
- cause: header coordinates used as the freeze boundary
- confidence: sure

## Pixel's widget resize example has no resize handles
- where: src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)
- scenario: Open android-fragmented and try to resize the placed Clock widget as described. The story renders affordances, but the home-screen grid never emits resize handles because its config omits resizable.
- evidence: read
- severity: low
- size: function
- cause: widget sizing modeled only at creation
- confidence: sure

## Windows 8 Start fills across rows before filling down a column
- where: src/nuts/grid-scenarios/presets/windows.ts:135 (WINDOWS_START_PRESETS)
- scenario: Open win8-start-screen. Internet Explorer lands to the right of Desktop at column 4, row 0, although its 2×2 footprint fits directly below Desktop at column 0, row 2. The four-row cap allows horizontal growth but the fixture still uses row-major first fit, so it does not exercise the column-first flow it describes.
- evidence: read
- severity: low
- fix: src/layout/grid/config.ts, src/layout/grid/strategy.ts, src/layout/grid/tiling.ts, src/layout/grid-cells.ts, src/layout/cell-packer.ts
- size: design
- cause: fixed row count used as a substitute for column-first packing
- confidence: sure

## The keyboard gives the space bar a generic panel name
- where: src/nuts/grid-scenarios/presets/keyboard.ts:43 (ANSI_60_ROWS)
- scenario: Navigate to the space bar in either keyboard preset with a screen reader. The empty printed legend also becomes an empty meta.title, causing the rendered key's accessible name to fall back to its panel kind and sibling number. It should announce Space even when the keycap has no printed legend.
- evidence: read
- severity: low
- size: function
- cause: display legend reused as accessible name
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
