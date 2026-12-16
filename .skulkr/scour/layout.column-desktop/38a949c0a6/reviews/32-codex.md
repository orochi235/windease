## A second flat wrapper can hide a strategy's option schema
- where: src/layout/config-check.ts:245 (registerSharedFlatFields)
- scenario: Configure `desktopStrategy(desktopStrategy(columnStrategy))` with flat `{ overflowMode: 'clip' }`. Both desktops pass the same flat bag down to column, which treats `clip` as its default scroll mode. The warning that `desktopStrategy(columnStrategy)` gives for this value disappears with the extra desktop. Registration compares only the two desktop field definitions, which are identical, and loses the already registered column schema.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: design
- cause: shared flat schema lookup stops at the immediate wrapper
- confidence: sure

## A shared rectangle channel can be overwritten with an incompatible coordinate
- where: src/layout/channel-rects.ts:36 (mapChannelRects)
- scenario: A custom icon strategy emits two left-aligned rectangles for one icon, reusing the same channel key for x. In a 300px desktop with `iconFrom: 'top-right'`, rectangles at x=10 with widths 100 and 40 should mirror to x=190 and x=250 respectively. Both transformed values are written to the shared key, so whichever rectangle is declared first gets the other's x. The channel declaration accepts this configuration even though it cannot express both results.
- evidence: read
- severity: low
- fix: src/layout-types.ts
- size: design
- cause: overlapping rectangle channel keys
- confidence: sure

## One distant explicit grid cell allocates all intervening rows
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: A spreadsheet-like grid can use the documented `placement.cell` to place one tile at the last row of an imported sheet. With 16,384 configured columns and a tile at zero-based row 1,048,575, the mask requests a 2 GiB typed array even if every other cell is empty. Layout can fail or exhaust memory simply by reserving that one tile.
- evidence: read
- severity: low
- fix:
- size: design
- cause: dense allocation up to the highest reserved row
- confidence: sure

## An invalid control entry hides the diagnostic that the minimize shorthand is ignored
- where: src/layout/config-check.ts:224 (hasValidValue)
- scenario: While adding controls to a desktop with `minimizable: true`, set `controls: ['close', 'minimise']`. The checker reports the misspelled control but leaves the shorthand apparently effective. Layout filters out the misspelling, uses the explicit list and removes the existing minimize button. The precedence check should recognize an active list even when some entries generate their own diagnostics.
- evidence: read
- severity: low
- fix: src/layout/desktop-controls.ts
- size: design
- cause: conflict activation requires every list entry to validate
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 6 -->
