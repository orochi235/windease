## A sparse grid reservation allocates storage for every preceding row
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: A spreadsheet-style grid with 4,096 fixed-width columns and one item at row 500,000 reserves a single cell yet allocates about 244 MiB of occupancy storage. Opening several such sparse grids can exhaust memory although the reservation itself needs one word.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: occupancy uses a dense array indexed by absolute row
- confidence: sure

## A nested flat wrapper can lose validation for a shared option
- where: src/layout/config-check.ts:245 (registerSharedFlatFields)
- scenario: Configure `desktopStrategy(desktopStrategy(columnStrategy))` with flat `{ overflowMode: 'clip' }`. Both desktops accept it and forward it to column, which only accepts `'scroll'` or `'unplaced'`. The outer registration sees identical desktop specs at that key and drops the inner wrapper's shared-field validation, so the checker returns no diagnostic even though column falls back to scrolling.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: shared-field registration retains only immediate schema differences
- confidence: sure

## An incomplete zoom record can crash layout or the restore gesture
- where: src/layout/desktop-controls.ts:125 (zoomOf)
- scenario: A host reopens a desktop window with stored placement `{ x: 0, y: 0, size: { w: 400, h: 300 }, zoomRecord: { wrote: { x: 0, y: 0 } } }` and enables the zoom control. Label calculation calls `sameSize` with missing `wrote.size` and throws. If the saved record has the matching size but lacks `prior`, layout labels the control “restore size” and clicking or dragging throws instead. Placement bags accept both JSON shapes. An incomplete record should be treated as inactive.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: presence check substitutes for validating the stored record
- confidence: sure

## Transforming rectangle channels can overwrite geometry shared by two rectangles
- where: src/layout/channel-rects.ts:36 (mapChannelRects)
- scenario: A custom strategy reports two disjoint horizontal bands for an item using a shared `x` and `w` channel and separate `y` and `h` channels. Under Warp's tilt the bands are at different depths, so their transformed positions and widths differ. The last band's writes replace the first band's transformed `x` and `w`; reversing the declarations changes which band is drawn incorrectly. The declared channel type permits both bands to share keys.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/layout/warp.ts
- size: design
- cause: one output slot can represent multiple independently transformed coordinates
- confidence: sure

## A literal dotted option can hide a nested config conflict
- where: src/layout/config-check.ts:203 (hasValidValue)
- scenario: Wrap a custom strategy in desktop. Its schema declares the literal key `'inner.a'` alongside mutually exclusive numeric keys `a` and `b`. With `{ inner: { a: 1, b: 2 } }`, the forwarded conflict refers to `inner.a` and `inner.b`. The checker resolves the first as the absent flat key and emits no conflict even though both nested options reach the strategy.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: forwarded option paths and literal keys share a string representation
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 5 findings, files read: 6 -->
