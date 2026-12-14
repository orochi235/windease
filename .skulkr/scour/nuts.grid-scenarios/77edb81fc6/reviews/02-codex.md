## Resizing a spreadsheet row shifts cells into the wrong columns
- where: src/nuts/grid-scenarios/presets/excel.ts:46 (frozenSheet)
- scenario: In the Excel preset, drag down the bottom edge of the A heading by one 21px row pitch. With tracks configured only for columns, the vertical affordance gives that heading a two-row span. A1 then packs into the next available column under B. Resizing a sheet row should increase its track height and preserve the cells' column alignment.
- evidence: read
- severity: medium
- size: line
- cause: fixed row height configured without row tracks
- confidence: sure

## The Excel preset freezes the sheet headings while the promised data row and column scroll away
- where: src/nuts/grid-scenarios/presets/excel.ts:30 (frozenSheet)
- scenario: Open Excel Frozen Panes and scroll down and right. The A letter heading and the row-number gutter remain sticky on their respective axes, but A1 scrolls on both axes. The preset advertises freezing worksheet row 1 and column A, which includes A1 on both axes.
- evidence: read
- severity: low
- size: function
- cause: header coordinates used as the freeze boundary
- confidence: sure

## The space bar loses its accessible name in both keyboard presets
- where: src/nuts/grid-scenarios/presets/keyboard.ts:43 (ANSI_60_ROWS)
- scenario: Navigate to the space bar in either ANSI keyboard preset. The empty visual legend is also written to meta.title, and Container's accessibleName falls back to “panel 57”. The visual key can stay blank while assistive technology announces “Space”.
- evidence: read
- severity: low
- size: function
- cause: blank display legend reused as accessible name
- confidence: sure

## Dropping an icon into a vacant Pixel home-screen cell can return it to its old cell
- where: src/nuts/grid-scenarios/presets/pixel.ts:63 (pixelHome)
- scenario: In Android Fragmented, drag app-1 from the upper-left cell to the vacant fourth cell of the top row. The page uses an insertion drop, so the drag clears app-1's explicit cell. The other two icons and the clock keep their explicit cells, and first-fit puts app-1 back in the now-vacant upper-left cell regardless of its new childOrder index. The icon should stay in the empty cell where it was dropped.
- evidence: read
- severity: medium
- size: function
- cause: ordered insertion used for a page with fixed icon positions
- confidence: sure

## The Windows 10 Start fixtures overstate what happens to the gaps between tiles
- where: src/nuts/grid-scenarios/presets/windows.ts:101 (WINDOWS_START_PRESETS)
- scenario: Compare the Explore group in the six-column and eight-column presets. In the six-column layout, the 1×1 Groove tile fits beside Microsoft Edge in the first row, contrary to the claim that nothing can fill the two-column holes. In the eight-column layout, Edge and Photos pair up, but Movies and Groove leave three empty cells in their first row and four in their second. The stress descriptions should match the remaining holes.
- evidence: read
- severity: low
- size: line
- cause: stress text overlooks the small tile and the unpaired third wide tile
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
