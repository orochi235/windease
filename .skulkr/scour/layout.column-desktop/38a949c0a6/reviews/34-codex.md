## Reserving a distant grid cell allocates storage for every intervening row
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: Give a headless grid 1,024 columns and a single explicitly positioned item at row 10,000,000, as when displaying a sparse coordinate space with fixed cells. Reserving one cell demands about 1.28 GB of bitmap storage, and repeatedly laying out the grid can exhaust the process. The empty rows should not require bitmap storage.
- evidence: read
- severity: low
- fix:
- size: design
- cause: dense bitmap indexed by absolute row
- confidence: sure

## Nested desktop drops the outer shorthand conflict when an inner bag is supplied
- where: src/layout/desktop-controls.ts:69 (withControlConflicts)
- scenario: Check desktopStrategy(desktopStrategy()) with { controls: ['zoom'], minimizable: true, inner: {} }. The inherited flat conflict causes registration of the outer conflict to be skipped. The empty inner bag then disables the inherited conflict, so no diagnostic says that the outer controls list overrides minimizable, even though it does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: conflict deduplication ignores forwarding scope
- confidence: sure

## Warp loses the flat fallback for a wrapped strategy without a schema
- where: src/layout/config-check.ts:297 (inheritSharedFlatFields)
- scenario: Put a custom icon strategy that reads an iconGap option and declares no configSpec inside desktopStrategy, then compose that desktop with warp and tilt. The desktop still forwards flat { iconGap: 8 } to its icon strategy. The unwarped checker accepts the key, but the warped checker flags it as unknown because cloning the schema carries shared field checks without carrying the untyped fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: untyped forwarding metadata omitted from schema copy
- confidence: sure

## Fractional tab boundaries can detach an inactive tab from its warped band
- where: src/layout/channel-rects.ts:39 (mapChannelRects)
- scenario: Lay out seven stacked tabs with tabSize: 100 / 7 and the first tab active. The last tab's bottom computes as 100.00000000000001 while the band ends at 100. Under a vertical swell pass, strict containment rejects the band as the last tab's enclosing frame. The withheld tab is warped independently, changing its width and alignment relative to the band and the other tabs.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: exact containment comparisons on computed rectangle edges
- confidence: sure

## Invalid class-backed inner options can pass config validation
- where: src/layout/config-check.ts:342 (checkKeys)
- scenario: Use the documented inner option bag with the class-backed columns pattern in src/layout/config-check.test.ts, but have its cols getter return the string '3' after reading a form field. Desktop forwards the bag, and column reads the getter and falls back to auto columns. The checker skips the prototype getter unless checking its participation in a conflict, so it reports no invalid value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validation enumerates own entries while strategies read inherited fields
- confidence: sure

## A narrow item can make column layout scan thousands of empty tracks for every placement
- where: src/layout/column.ts:138 (lowestRun)
- scenario: Pack 2,000 sprite rectangles and one 1px-wide sprite into a 4,096px atlas with the default column width and no gap. The narrow item makes 4,096 tracks. Every orientation of every sprite scans essentially the entire track list, even when the first run reaches the provably lowest top of zero. This makes layout cost grow with the atlas width even with large stretches of identical empty tracks.
- evidence: read
- severity: low
- fix:
- size: function
- cause: full track sweep after reaching the minimum possible height
- confidence: sure

## An incomplete column pocket configuration is silently disabled
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: Configure a column packer with pocket: { w: 40 } while building the small-sprite pocket shown in README.md. The checker treats the missing h as a valid omitted option, even though packPocketSize disables the entire pocket without both dimensions. It should identify the missing dimension so the host can distinguish a disabled pocket from a configured one.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts, src/layout/pack.ts
- size: design
- cause: pocket schema cannot require its dimensions
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 7 findings, files read: 6 -->
