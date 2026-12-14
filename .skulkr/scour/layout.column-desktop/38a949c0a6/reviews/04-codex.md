## Unknown config keys inherited from Object.prototype bypass the unknown-key diagnostic
- where: src/layout/config-check.ts:162 (checkKeys)
- scenario: Check a strategy with no declared `constructor` key against an options bag containing `constructor: 'card'` → the checker treats the inherited Object constructor as a field spec and prints an expected-type diagnostic containing a function instead of reporting the unknown key.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: line
- cause: field lookup includes inherited properties
- confidence: sure

## Config diagnostics can throw while reporting invalid values
- where: src/layout/config-check.ts:213 (checkKeys)
- scenario: Pass `{ iconFrom: 1n }` to the exported checker with desktop's spec → the options bag type accepts it and desktop's corner selection falls back to top-left, but the checker throws on `JSON.stringify(1n)` instead of returning a diagnostic. The same rendering path throws for a circular object passed as an enum value or a list entry.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: diagnostics use throwing JSON serialization
- confidence: sure

## Composite configs lose the inner strategy's conflict diagnostics
- where: src/layout/config-check.ts:206 (checkKeys)
- scenario: Check `desktopStrategy(columnStrategy)` with `inner: { cols: 3, columnWidth: 80 }` → both fields pass and no conflict is reported, although checking the same bag against column directly reports the mutual exclusion and column silently uses `cols`. The flat composite spelling also loses column's conflict because compositeSpec only returns the wrapper's relationships.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts, src/layout/inner-config.ts
- size: design
- cause: composite specs carry inner field definitions without their relationships
- confidence: sure

## A narrow masonry item makes each wide item's search quadratic in the column count
- where: src/layout/column.ts:122 (lowestRun)
- scenario: Pack a desktop-width gallery of 500 roughly 960px wide thumbnails and one 1px divider in a 1920px container with default gap and column width → the divider sets a 1px pitch, and each thumbnail rescans roughly 960 columns for each of roughly 960 overlapping runs. A single layout makes about 460 million height visits, enough to stall interactive layout, although adjacent runs differ by only one column at each end.
- evidence: read
- severity: medium
- fix: src/layout/column.ts
- size: function
- cause: overlapping runs recompute their maximum from scratch
- confidence: likely

## A distant explicit grid cell allocates storage for all rows before it
- where: src/layout/cell-packer.ts:56 (CellMask.write)
- scenario: Use the documented explicit cell API to show a handful of populated cells from a large spreadsheet in a 1024-column unbounded grid, including one at row 999999 → reserving that one cell allocates about 122 MiB despite the intervening rows being empty, and the allocation is repeated on each layout that rebuilds the packer.
- evidence: read
- severity: low
- fix: src/layout/cell-packer.ts
- size: design
- cause: dense mask indexed by absolute row
- confidence: sure

## Zoom can make a previously visible window permanently unplaced
- where: src/layout/desktop-controls.ts:210 (dispatchControl)
- scenario: Dispatch the zoom click through a headless ContainerHost after its viewport shrinks to zero width, while its window still has a valid size and the strategy still returns its control → zoom writes `size.w: 0`, so desktop's itemSize rejects the window and removes its restore affordance. Making the viewport positive again leaves the window unplaced because the zero is stored.
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts
- size: line
- cause: zoom persists a size layout cannot render
- confidence: sure

## Dragging a zoomed window on the y axis changes its x position
- where: src/layout/desktop-controls.ts:254 (unzoomForDrag)
- scenario: Zoom a 200px wide window to a 400px desktop with `drag: 'y'`, then drag its title band straight down at x=200 → desktop correctly zeros the x delta, but unzoom writes x=100 to anchor the restored band. A y-only drag should leave x unchanged.
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts, src/layout/desktop.ts
- size: function
- cause: unzoom anchoring ignores the permitted drag axes
- confidence: sure

## Resizing a clamped window from the right or bottom can move its locked origin
- where: src/layout/desktop.ts:499 (resizeWindow)
- scenario: In a 300px desktop with `clamp: 'all'`, a 100px window stored at x=260 shows at x=200. Give it `lock.move` and drag the right edge left by 30px → the patch writes only w=70, and layout reapplies the stale stored x=260 with the new width, moving the displayed left edge to x=230 and leaving the displayed right edge at x=300. The dragged edge should reach x=270 with the left edge stationary.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts
- size: function
- cause: resize starts at the shown rect but leaves the old clamped origin in storage
- confidence: sure

## An iconified window's resize seam edits its window dimensions without resizing the icon
- where: src/layout/desktop.ts:371 (layers)
- scenario: Wrap a resizable strip, minimize a window to an icon alongside a disk, and drag the strip seam to resize the icon → forwarded strip dispatch writes the window's real placement size. The next layout strips that size from the synthetic icon, so the icon does not keep the new extent, and restoring the window reveals the icon resize's size on the window itself. Grid span edits likewise fail to take effect on the icon.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts
- size: design
- cause: icon layout and forwarded writes use different placement data
- confidence: sure

## Nested grid track seams write to config that the next icon layout ignores
- where: src/layout/desktop.ts:683 (dispatchAffordance)
- scenario: Use a grid icon layer with resizable pixel tracks declared under `inner.tracks`. Drag its track seam → forwarded grid dispatch updates top-level `tracks`, while desktop reads the unchanged `inner.tracks` on the next layout. The seam does not retain the resize, and the store gains an ignored config key.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts, src/layout/forward.ts, src/layout/grid.ts
- size: design
- cause: config reads are scoped to the inner bag and mutations still target the outer bag
- confidence: sure

## Desktop drops hover coordinates before laying out icons
- where: src/layout/desktop.ts:560 (compose)
- scenario: Use a `warp(..., [swell(...)])` strategy for the icon layer and move the pointer over an icon → ContainerHost supplies the transient pointer, but desktop never forwards it, so the icons stay static. A mirrored icon layer needs the pointer in the same reflected frame as the preview cursor.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts
- size: function
- cause: inner layout input omits the pointer
- confidence: sure

## Mirrored sticky icons still stick to the unmirrored edge
- where: src/layout/desktop.ts:322 (flipResult)
- scenario: Use a scrollable horizontal strip with a sticky leading disk as the icon layer and pick `iconFrom: 'top-right'` → the disk's rect is mirrored to the right, but its sticky inset remains relative to the visible leading edge. The renderer still applies left-edge stickiness and the disk scrolls away from the right edge where the mirrored layout put it.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts, src/layout-types.ts
- size: design
- cause: rectangle reflection leaves leading-edge sticky metadata unchanged
- confidence: sure

## Mirroring a strip seam can arm the wrong pane for destruction
- where: src/layout/desktop.ts:305 (flipAffordance)
- scenario: Put two disk icons in a resizable horizontal strip with `resizeMode: 'neighbor'`, `overshoot: 'destroy'`, and `iconFrom: 'top-right'`. Drag the seam through the left-hand disk's minimum → the displayed bounds reverse, but the bury targets still name the original ends. The React gesture uses the displayed direction and can arm and destroy the right-hand disk instead.
- evidence: read
- severity: high
- fix: src/layout/desktop.ts
- size: function
- cause: mirrored affordance preserves unmirrored bury targets
- confidence: sure

## An icon strip can hide an icon without drawing its reveal handle
- where: src/layout/desktop.ts:560 (compose)
- scenario: Use a strip icon layer with `resizeMode: 'neighbor'` and `overshoot: 'hide'`. Overshoot a seam to hide a disk → the strip's reveal pass receives no hidden items from desktop, so the user gets no reveal handle for the icon even though the host supplies the hidden child to desktop. A standalone strip emits it.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts, src/layout/forward.ts
- size: function
- cause: inner layout input omits hidden children
- confidence: sure

## A sticky disk can paint above a desktop window
- where: src/layout/desktop.ts:578 (compose)
- scenario: Wrap a scrollable strip containing one sticky disk and overlap it with the first desktop window → the strip returns the disk at z=2 and desktop retains it, while the window gets z=1. The disk paints above the window although desktop promises to put icons underneath.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts
- size: function
- cause: wrapper and icon strategy use overlapping stacking ranks
- confidence: sure

## A flat icon overflow option works but is diagnosed as invalid
- where: src/layout/desktop.ts:657 (desktopStrategy)
- scenario: Configure `desktopStrategy(columnStrategy)` with the supported flat form `{ overflowMode: 'unplaced' }` to bound icons → column receives and honors it, but desktop's field spec replaces the inner field and reports that the value must be `'clip'` or `'scroll'`.
- evidence: read
- severity: low
- fix: src/layout/desktop.ts, src/layout/inner-config.ts
- size: design
- cause: flat config field collision replaces the inner validator
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts
src/layout/desktop.ts

<!-- done: 16 findings, files read: 6 -->
