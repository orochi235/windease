## Flat grid scenarios omit all three Launchpad app grids
- where: src/nuts/grid-scenarios/presets/index.ts:41 (gridContainerIds)
- scenario: Call presetGridScenarios() to exercise the built-in grid presets. Each Launchpad preset contributes its three-icon mac-dock, but lp-page is filtered out because its strategy is page-grid. The returned scenarios never exercise the advertised 30-, 35-, or 40-app grids. The Exotic Grid story already recognizes page-grid as a grid-backed container. Flat extraction should expose the visible inner grid at its page viewport with the inner grid options, so the existing grid-only consumer can run it.
- evidence: read
- severity: medium
- size: design
- cause: strategy filter only recognizes unwrapped grids
- confidence: sure

## Excel's row-number headings use strings that are clipped in their own column
- where: src/nuts/grid-scenarios/presets/excel.ts:35 (frozenSheet)
- scenario: Open the frozen sheet and scroll down to row 12. The tile title is row12, and the story ellipsizes the title inside a 32px column with 8px of horizontal padding. The heading loses its distinguishing digits, while the spreadsheet row heading should display the number 12, which fits. The internal cell-row12 ID can continue to identify the node.
- evidence: read
- severity: low
- size: line
- cause: internal row reference reused as visible title
- confidence: likely

## The fragmented Pixel preset accepts the widget its fixture says cannot fit
- where: src/nuts/grid-scenarios/presets/pixel.ts:188 (android-fragmented)
- scenario: Drag the picker's 3×3 Weather widget onto the first column of the fourth row. The page has just two free rows there. The configured cell drop clamps the height to the two rows below that cell, accepts the drop, and renders a 3×2 widget still titled Weather 3×3. The fixture says the widget needs a rectangle of its own shape, so this drop should leave it in the picker. The area-only canAccept check can stay unchanged.
- evidence: read
- severity: medium
- fix: src/layout/grid/config.ts, src/layout/grid/strategy.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: the preset enables cell drops without a strict span requirement
- confidence: likely

## Reordering the Windows 11 snap zones can hide the tall window
- where: src/nuts/grid-scenarios/presets/windows.ts:178 (win11-snap-left-tall)
- scenario: Drag Edge by its title below Explorer. The preset enables reordering even though the three zones require a fixed topology. With Edge ordered after Terminal and Explorer, the two 1×1 windows fill the first row. Neither column then has two free rows, so Edge disappears into unplaced. The preset should retain all three defined snap zones after an enabled gesture.
- evidence: read
- severity: medium
- size: function
- cause: reorderable flow used for fixed snap zones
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
