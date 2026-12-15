## A class-backed inner config can make the checker report conflicts among unused options
- where: src/layout/config-check.ts:214 (hasValidValue)
- scenario: Wrap column in desktop and supply flat `cols: 3` and `columnWidth: 100` with `inner: new ColumnOptions()`, where the class initializes its own `cols = 2`. The desktop reads the nested bag and ignores both flat fields. The checker rejects the nested bag and then reports the two unused flat fields as mutually exclusive. Diagnostics should agree with the bag the strategy uses.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: function
- cause: the checker and the composite use different predicates for a nested options bag
- confidence: sure

## South corners shrink title controls even when the controls can sit beside them
- where: src/layout/desktop-controls.ts:177 (controlAffordances)
- scenario: Give a 100×20 window a close control, the default 22px title band, and only the southwest resize corner with the default edge size. A 20×20 close box at the right fits clear of the 10×10 southwest corner. The code subtracts 10px from the full band and emits a 10×10 close box instead of using the available space.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: bottom corner height is applied as a full-width inset
- confidence: sure

## A single distant explicit cell allocates storage for every row above it
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: An app uses the documented explicit grid cell placement to preserve row and column coordinates when displaying spreadsheet data. In a grid with 1,024 columns, a single 1×1 panel at row 1,000,000 allocates a 128 MB typed array, even though all earlier rows are empty. Each new layout can allocate that much again. Storage should scale with occupied rows or chunks in this sparse case.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: design
- cause: a dense bitmap is indexed by the highest occupied row
- confidence: sure

## An incomplete pocket size silently disables pocket packing
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: A caller configuring the documented pocket feature writes `pocket: { w: 40 }` and omits the height. The checker returns no problems because nested keys are all optional, then `packPocketSize` disables the entire feature. A configured pocket should require both positive dimensions or report which one is missing.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts, src/layout/pack.ts
- size: design
- cause: the pocket schema cannot require its dimensions
- confidence: sure

## Column rotates items that tie on both criteria described in the README
- where: src/layout/column.ts:167 (columnStrategy.layout)
- scenario: Pack a 300×300 square followed by a 40×80 item into a 600px-wide container with three fixed columns and `rotate: true`. The second item fits in the empty third column in either orientation and neither changes the tallest column. The README says ties stay upright, but the extra bottom-edge comparison turns it to 80×40. The strategy's own comment documents that extra comparison, so the public rotation rule needs to describe it.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: the public rotation rule omits the final comparison
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

`src/layout/desktop.ts` is absent from the frozen commit. The split desktop sources were used as caller context.

<!-- done: 5 findings, files read: 5 -->
