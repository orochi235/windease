## Flat options lose validation against deeply wrapped strategies
- where: src/layout/config-check.ts:282 (checkKeys)
- scenario: Check `floatingStrategy(desktopStrategy(columnStrategy))` with flat `{ overflowMode: 'clip' }`. Both wrappers forward the same bag and desktop accepts `clip`, but column only understands `scroll` or `unplaced`. The checker returns no diagnostic. Checking the same desktop and column without the outer floating wrapper reports the rejected column option.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: function
- cause: Flat validation only consults the current schema's immediate shared fields.
- confidence: sure

## A sparse grid allocates occupancy for every empty row before a distant cell
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: A spreadsheet-style grid with 4,096 fixed columns loads a cell at row 500,000 and a few cells near the top. Reserving the distant cell allocates about 244 MiB for one occupancy mask even though almost all rows are empty. Memory should scale with the rows or blocks actually occupied so sparse documents can lay out without a large allocation or process failure.
- evidence: read
- severity: medium
- fix: src/layout/cell-packer.ts
- size: design
- cause: The occupancy bitset is indexed and grown by absolute row.
- confidence: sure

## Perspective silently overwrites geometry when rectangles share channel keys
- where: src/layout/channel-rects.ts:36 (mapChannelRects)
- scenario: A custom strategy publishes two full-width bars at different heights, reusing the same x and width channel keys and giving each bar its own y and height keys. This satisfies the declared rectangle channel type and works before wrapping. Under tilt the bars have different projected widths because their bottom edges sit at different depths. The last rectangle overwrites the shared x and width, so the first bar is drawn using the second bar's horizontal geometry. The contract should prevent sharing keys whose transformed values can diverge or represent each transformed rectangle independently.
- evidence: read
- severity: low
- fix: src/layout-types.ts
- size: design
- cause: Multiple projected rectangles write to the same scalar channels.
- confidence: sure

## Desktop controls disappear at a usable resize floor
- where: src/layout/desktop-controls.ts:217 (controlAffordances)
- scenario: Use `resizable: true`, `controls: ['close']`, and no title drag on a 12×12 window, the default resize floor. The four corner handles each occupy a 6×6 quadrant. Every candidate control band has zero free width and the fallback still respects the full corner insets, so the close button disappears from both pointer and keyboard access. Reserve usable control space when allocating resize handles at the floor.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts, src/layout/desktop/resize.ts
- size: design
- cause: The title controls search only the space left after the resize corners partition the window.
- confidence: sure

## Class-backed inner options can select a layout branch without its conflict warning
- where: src/layout/config-check.ts:204 (hasValidValue)
- scenario: Pass `{ inner: new Columns() }` to `desktopStrategy(columnStrategy)`, where `Columns` initializes `columnWidth = 100` and exposes a computed `get cols() { return 3; }`. The desktop forwards the option bag and column uses three columns, silently ignoring the specified width. The checker misses the mutual exclusion because the getter lives on the prototype. The layout and its diagnostic should agree about which declared options are present.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: Conflict validation requires own properties while the wrapped layout reads inherited values.
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 5 findings, files read: 6 -->
