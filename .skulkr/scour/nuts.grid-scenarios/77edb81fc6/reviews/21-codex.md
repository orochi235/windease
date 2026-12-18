## Grid scenario extraction substitutes a populated page for a selected empty page
- where: src/nuts/grid-scenarios/presets/index.ts:63 (presetGridScenarios)
- scenario: Pass a page-grid preset configured with three assigned pages, an icon on page 0, and saved state selecting page 2. The pager shows page 2 empty, but extraction returns the icon on page 0 because it infers the last page from item channels. The flat scenario should contain no items.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: item channels omit configured empty pages
- confidence: sure

## Flowed grid scenarios lose the pager's bounded overflow setting
- where: src/nuts/grid-scenarios/presets/index.ts:73 (presetGridScenarios)
- scenario: Use a flowed page-grid with a 120px page body and a 200px-high row. The pager passes overflowMode 'unplaced' to the grid and shows an empty page for the oversized item. Extraction keeps the item but omits that overflow option, so laying out the extracted scenario places it past the page edge. The extracted input should reproduce the wrapped grid's refusal.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: innerOptions called without the wrapped grid strategy
- confidence: sure

## Dragging an app out of the fixed Pixel page ignores the destination insertion point
- where: src/nuts/grid-scenarios/presets/pixel.ts:21 (pixelPageOrder)
- scenario: In android-full-by-count, drag app-1 to the insertion position before Recorder in the picker. The controlled-drop callback receives the source page's new order as its first argument and the picker's proposed order as toOrder. It looks for app-1 in the source order, gets -1 and appends it after Recorder. It should use the destination proposal so release preserves the indicated insertion point.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: departure callback reads source order as destination order
- confidence: sure

## Grid scenario extraction throws when a supported stack contains a grid
- where: src/nuts/grid-scenarios/presets/index.ts:53 (presetGridScenarios)
- scenario: Put a grid preset such as Excel's sheet in the active tab of a preset using the built-in stack strategy and pass it to presetGridScenarios. layoutTree throws "no strategy registered as stack" before reaching the sheet. Extraction should return the active sheet's scenario at the size the stack gives it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: extraction uses a registry limited to strategies in the bundled grid fixtures
- confidence: sure

## Returning an icon to its original Pixel cell breaks the next occupied-cell reorder
- where: src/nuts/grid-scenarios/presets/pixel.ts:32 (pixelPageOrder)
- scenario: In android-full-by-count, take app-1 to the picker and drop it back into the vacant upper-left cell. The callback appends app-1 to childOrder while restoring its original cell. Now drag app-3 to the insertion seam immediately before app-1. The callback indexes slots by childOrder and sends app-3 to app-20's old cell at the other end of the page. It should reorder the occupied slots around the selected seam in visual cell order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed cell ordering is inferred from childOrder after a cell arrival appends
- confidence: likely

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
