## Reserving a distant grid cell allocates the entire empty prefix
- where: src/layout/cell-packer.ts:61 (CellMask.write)
- scenario: A spreadsheet-style grid imports one explicit cell at row 1,000,000 with 16,384 columns and no row cap. Grid reserveExplicit accepts the position, then the mask allocates about 1.9 GiB to record one occupied cell. Layout can exhaust memory even though the reservation only needs one word.
- evidence: read
- severity: low
- fix: src/layout/cell-packer.ts
- size: design
- cause: dense mask indexed by absolute row
- confidence: sure

## Config checks skip invalid values supplied by class getters
- where: src/layout/config-check.ts:342 (checkKeys)
- scenario: Give desktopStrategy(columnStrategy) an inner class instance whose cols getter returns 0. The wrapper accepts and forwards the instance, column reads the getter and falls back to automatic sizing, and checkStrategyConfig returns no diagnostic. The same cols value supplied as an own property is reported. The existing class-instance test uses a cols getter as an input.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: own enumerable iteration misses recognized inherited values
- confidence: sure

## Warp drops the allowance for flat config keys of an untyped inner strategy
- where: src/layout/config-check.ts:297 (inheritSharedFlatFields)
- scenario: Wrap a desktop over a custom icon strategy without configSpec in a Warp pass. A flat icon option such as density still reaches the icon strategy, but checkStrategyConfig on the warped strategy reports it as unknown. The same option on the unwarped desktop is accepted by the checker.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: line
- cause: spec inheritance copies shared field metadata but loses the untyped inner marker
- confidence: sure

## Mirroring rectangles with a shared channel silently moves one to the wrong position
- where: src/layout/channel-rects.ts:48 (mapChannelRects)
- scenario: A custom icon strategy returns two channel rectangles with a shared x of 0 and widths 20 and 60. A desktop mirroring them across a 200px viewport needs x coordinates 180 and 140. The function traces the collision and writes 140 to the shared key, so the host reads the 20px rectangle 40px left of its mirrored position. The existing reuse test exercises this input. A shared key cannot represent both results and needs to be rejected or represented separately.
- evidence: read
- severity: low
- fix: src/layout/channel-rects.ts, src/layout-types.ts
- size: design
- cause: multiple transformed rectangles overwrite the same scalar
- confidence: sure

## Flat inner conflicts use the outer schema for shared keys
- where: src/layout/config-check.ts:443 (checkKeys)
- scenario: Wrap a custom icon strategy in desktop. The icon strategy declares overflowMode as 'scroll' or 'unplaced' and makes it exclusive with its countLimit option. With flat options overflowMode: 'unplaced' and countLimit: 3, the checker reports the desktop's enum mismatch but omits the exclusivity warning even though both values reach the icon strategy and are valid in its schema. Moving those same options into inner restores the warning.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts, src/layout/inner-config.ts
- size: design
- cause: inherited conflict resolution uses one merged schema and one state per path
- confidence: sure

## A move-locked desktop window exposes a zoom button that cannot act
- where: src/layout/desktop-controls.ts:163 (controlBox)
- scenario: Configure close and zoom on a window with lock.move and leave resize unlocked. The zoom box is emitted and the renderer offers a focusable Zoom button, but every activation is refused by dispatchControl. The control should be withheld or presented as disabled while the lock prohibits it, as the affordance path already does for resize locks.
- evidence: read
- severity: low
- fix: src/layout/desktop-controls.ts
- size: function
- cause: zoom availability checks move permission only at dispatch
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 6 findings, files read: 6 -->
