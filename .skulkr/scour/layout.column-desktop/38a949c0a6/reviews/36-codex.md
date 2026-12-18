## Warp reports valid flat custom strategy options as unknown
- where: src/layout/config-check.ts:297 (inheritSharedFlatFields)
- scenario: Wrap a custom icon strategy that reads a flat `iconGap` option and declares no configSpec in `desktopStrategy`, then wrap that desktop in `warp`. With `{ iconGap: 8 }` the icon strategy still gets its option, but the warped schema reports it as unknown. The same config passes the unwarped schema.
- evidence: read
- severity: low
- size: line
- cause: schema extension copies shared field metadata and drops the untyped flat inner marker
- confidence: sure

## An outer desktop loses its minimize shorthand diagnostic when its inner desktop is configured separately
- where: src/layout/desktop-controls.ts:68 (withControlConflicts)
- scenario: Configure `desktopStrategy(desktopStrategy())` with `{ controls: ['close'], minimizable: true, inner: { controls: ['minimize'] } }`. The outer desktop ignores `minimizable`, but the checker emits no warning for it. The inherited flat-only conflict prevented installing an outer conflict and stops applying as soon as `inner` is an object.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: conflict deduplication ignores scope
- confidence: sure

## A distant explicit cell allocates occupancy for all intervening rows
- where: src/layout/cell-packer.ts:59 (CellMask.write)
- scenario: Use the documented explicit-cell API to import a sparse sheet into a 16,384-column uncapped grid, with one item at `cell: { col: 0, row: 999999 }`. Reserving the one cell allocates 512 million 32-bit words, about 1.9 GiB, before layout can place it. Layout can run out of memory even with a single item occupying one cell.
- evidence: read
- severity: low
- size: design
- cause: dense occupancy storage extends to the highest reserved row
- confidence: sure

## An incomplete column pocket silently disables pocketing
- where: src/layout/column.ts:79 (columnStrategy.configSpec)
- scenario: Configure `pocket: { w: 80 }` while setting up a desktop's column icon layout. Config validation reports no problem because all nested keys are optional, then `packPocketSize` rejects the whole pocket and small items flow normally. The checker should flag that both positive dimensions are required when a pocket is set, including when a responsive threshold temporarily supplies zero.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: optional-field schema cannot express a complete positive size
- confidence: sure

## Resizing a clipped desktop can put the restore button outside the viewport
- where: src/layout/desktop-controls.ts:312 (dispatchControl)
- scenario: Enable `controls: ['zoom']` with the default end alignment and use a responsive desktop that clips overflow. Zoom at width 900, then shrink the desktop to width 600. The window stays 900 pixels wide and the restore button still ends at x=900. Even `clamp: 'all'` keeps the oversized window at x=0, leaving the restore button offscreen. A zoomed window should fit the current desktop so that its restore control stays reachable.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: function
- cause: zoom freezes viewport-dependent dimensions in placement
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 5 findings, files read: 6 -->
