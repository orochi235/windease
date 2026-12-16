## The column checker accepts pocket dimensions that disable pocketing
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: A host sets `pocket: { w: 0, h: 64 }` while deriving a pocket threshold from available sidebar width. The option checker reports no problem, but `packPocketSize` rejects the bag and every item continues through normal masonry. The checker should flag the width that makes the declared option unusable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pocket schema omits the positive bounds enforced on read
- confidence: sure

## Mirroring two rectangle channels that share an origin corrupts one rectangle
- where: src/layout/channel-rects.ts:35 (mapChannelRects)
- scenario: A custom desktop icon strategy exposes a background and a 20px badge, both at x=0, through two rectangle channel definitions that use the same x key and distinct width keys. Mirroring into the right corner of a 200px desktop requires x=100 for a 100px background and x=180 for the badge. Both transformed rects write the shared x channel, so the last definition moves the other rectangle to the wrong position. The public rectangle-channel contract should either disallow this unrepresentable schema or preserve independent coordinates.
- evidence: read
- severity: low
- fix: src/layout-types.ts
- size: design
- cause: coordinate keys may alias across independently transformed rectangles
- confidence: sure

## Adding a wrapper can silence a shared flat-option diagnostic
- where: src/layout/config-check.ts:240 (registerSharedFlatFields), src/layout/config-check.ts:282 (checkKeys)
- scenario: With `desktopStrategy(columnStrategy)`, flat `overflowMode: 'clip'` warns that column accepts only scroll or unplaced. Put the same strategy inside `floatingStrategy` and pass the same flat option. Both wrappers still forward the bag to column, which uses its scroll behavior, but the checker reports no issue because floating has no overflowMode field of its own and its new schema loses desktop's recorded column schema. A Warp that copies the desktop schema loses the same diagnostic.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts, src/layout/warp.ts
- size: design
- cause: secondary flat schemas are keyed by exact schema identity and do not survive composition
- confidence: sure

## Inherited options can affect layout while escaping conflict checks
- where: src/layout/config-check.ts:195 (hasValidValue), src/layout/config-check.ts:292 (checkKeys)
- scenario: Set desktop's nested column options to an instance with an inherited `get cols() { return 3; }` and an own `columnWidth = 100` field. The nested options bag is accepted, and column uses the getter's count and ignores columnWidth. The checker returns no mutual-exclusion warning because it only recognizes own properties; the equivalent plain options literal is diagnosed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: option presence is tested differently from how nested strategies read options
- confidence: sure

## A partially shaped zoom record can crash desktop layout
- where: src/layout/desktop-controls.ts:125 (zoomOf)
- scenario: A host uses the open placement bag to hydrate a positioned, sized desktop window with a preexisting `zoomRecord: { wrote: { x: 0, y: 0 } }`, for example from an app that saved position separately from size. With x=0, y=0 and a 200×150 placement size, rendering a zoom control calls sameSize and dereferences the missing wrote.size. A record with a matching wrote shape and missing prior also passes the check, then throws on restore or title drag. The desktop should only use a record with the geometry required by both paths.
- evidence: read
- severity: low
- fix:
- size: function
- cause: placement data is cast to ZoomRecord without checking its shape
- confidence: sure

## One distant explicit cell allocates space for every intervening row
- where: src/layout/cell-packer.ts:60 (CellMask.write)
- scenario: A sparse worksheet using grid cell coordinates has 1,024 columns and reserves a one-cell annotation at row 999,999. Reserving that single block allocates 32 million words, about 122 MiB, even when every other row is empty. Opening or laying out several such sheets can exhaust memory from a handful of children. Occupancy storage should scale with the rows or chunks that actually contain reservations.
- evidence: read
- severity: low
- fix:
- size: design
- cause: contiguous occupancy storage is indexed by absolute row
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 6 findings, files read: 6 -->
