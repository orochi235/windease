## Title controls cover a configured side resize strip
- where: src/layout/desktop-controls.ts:184 (controlAffordances)
- scenario: With `resizable: ['e']`, `controls: ['close']`, and a 200×100 window, the default end control occupies the last 22 pixels of the title band, overlapping the 6-pixel east resize strip. The control should leave that strip available for resize. Start controls have the same issue with a west-only resize strip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the between-corners candidate defaults to zero inset when a side strip exists without a top corner
- confidence: sure

## Title controls cover the bottom resize edge of short windows
- where: src/layout/desktop-controls.ts:176 (controlAffordances)
- scenario: A 100×20 window configured with `resizable: ['s']` and `controls: ['close']` gets a 20×20 button against its right edge. The button covers the rightmost 20 pixels of the south resize strip. The control geometry should keep the live strip clear when the title band reaches the bottom of the window.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: candidate height is bounded by the title band but has no input for bottom resize affordances
- confidence: sure

## Config warnings count inactive options as mutually exclusive
- where: src/layout/config-check.ts:340 (checkKeys)
- scenario: A custom layout declares `rowHeight` and `columnWidth` exclusive and ignores `rowHeight` under `mode: 'columns'`. A shared config that supplies both dimensions and selects columns correctly reports the ignored row height, then also tells the user to set only one dimension even though only column width is active.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a single active key suffices to report a clash among all valid keys
- confidence: sure

## Ignoring a nested config bag still lets its options trigger conflicts
- where: src/layout/config-check.ts:334 (checkKeys)
- scenario: A custom layout declares `pane` ignored when `preset` is set and declares `pane.width` and `pane.cols` exclusive. With `{ preset: 'compact', pane: { width: 120, cols: 3 } }`, the checker correctly says the pane bag is ignored, then reports a conflict within the unused bag. Both child keys should be inactive with their parent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: conflict activity follows exact key strings and ignores parent paths
- confidence: sure

## A distant explicit grid cell allocates storage for every preceding row
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: A sparse spreadsheet uses a grid with 1,024 columns and one explicitly placed cell at row 999,999. Reserving that one cell allocates 32 million words, about 122 MiB, even though every preceding row is empty. On memory-constrained clients this can make layout fail, and rebuilding the grid repeats the allocation. Explicit cell coordinates should not require allocating the empty prefix.
- evidence: read
- severity: low
- fix:
- size: design
- cause: dense occupancy storage indexed by absolute row
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

`src/layout/desktop.ts` is absent at the frozen commit. The replacement modules under `src/layout/desktop/` were read for call-site context.

<!-- done: 5 findings, files read: 5 -->
