## Column reports a class-backed pocket as invalid even while using it
- where: src/layout/column.ts:87 (columnStrategy.configSpec)
- scenario: Define a size class with own numeric fields `w = 80` and `h = 80` and supply `pocket: new PocketSize()` to a column host with 40×40 and 100×100 cards. The packing pass reads the two dimensions and diverts the smaller card, but the nested spec reports that `pocket` is a non-plain object where an object is expected. The checker should accept the shape the strategy reads and validate its dimensions.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: line
- cause: plain-object schema for a property-based option
- confidence: sure

## Grid orientation is reported as ignored when cell width is zero
- where: src/layout/config-check.ts:244 (hasValidValue)
- scenario: Configure a grid with `{ orientation: 'tall', cell: { w: 0 } }`, for example when passing a measured width before the cell is measured. Grid's fixed-cell reader requires a positive width, so it still uses tall orientation to choose the column count. The conflict checker treats any defined value under the opaque `cell` bag as active and prints that orientation is ignored.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: line
- cause: opaque cell schema cannot express the width predicate
- confidence: sure

## A drag changes its vertical grip after unzooming a short window
- where: src/layout/desktop-controls.ts:413 (unzoomForDrag)
- scenario: With `drag: true`, a 22px title band, and a window whose prior height was 10px, zoom it and grab the band 18px from its top. The first move restores the window with the pointer 18/22 × 10, about 8.2px, below its top. The next pointermove uses the original center-relative offset of +7px against the restored band's center at 5px, moving the window so the grip is now 12px down, outside the 10px band. The same drag should retain its restored grip.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts, src/react/AffordanceHandle.tsx
- size: function
- cause: fractional vertical unzoom anchor followed by pixel-offset tracking
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 6 -->
