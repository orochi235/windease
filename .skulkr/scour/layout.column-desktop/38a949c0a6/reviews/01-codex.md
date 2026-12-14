## A narrow masonry viewport can make items in disjoint columns overlap
- where: src/layout/column.ts:130 (lowestRun)
- scenario: A responsive container shrinks to 100 px with `cols: 5`, `gap: 50`, and successive items 60 px and 50 px wide. The columns shrink to zero width. The items reserve disjoint runs of three and two columns at y=0, but their actual x coordinates are 0 and 50, so they overlap by 10 px. The packer should account for the actual occupied footprints or refuse a placement that cannot fit.
- evidence: read
- severity: medium
- size: function
- cause: clamped coordinates diverge from the reserved runs
- confidence: sure

## Config validation treats inherited JavaScript properties as declared keys
- where: src/layout/config-check.ts:162 (checkKeys)
- scenario: Passing a strip config with its own `constructor: 'custom'` key produces a type diagnostic against the inherited Object constructor instead of reporting an unknown key. Only keys declared by the strategy or shared by the container should be recognized.
- evidence: read
- severity: low
- size: line
- cause: inherited spec lookup
- confidence: sure

## The config checker drops conflict rules when descending into inner config
- where: src/layout/config-check.ts:206 (checkKeys)
- scenario: Give `desktopStrategy(columnStrategy)` the config `{ inner: { cols: 4, columnWidth: 120 } }`. The checker reports no conflict and column silently uses `cols`. The same pair reports a conflict when checking column directly. The nested config should receive the same conflict diagnostic.
- evidence: read
- severity: medium
- fix: src/layout/inner-config.ts
- size: design
- cause: nested specs carry only field rules
- confidence: sure

## Tall explicit cells force the grid to allocate all preceding rows
- where: src/layout/cell-packer.ts:58 (CellMask.write)
- scenario: An uncapped 320-column grid used for a large coordinate board reserves a single item at row 1,000,000 via `reserveExplicit`. A single cell allocates about 40 MB of occupancy even though no earlier rows are occupied. Sparse explicit placement should consume storage in proportion to the occupied rows.
- evidence: read
- severity: low
- size: design
- cause: dense allocation indexed by highest reserved row
- confidence: sure

## A reservation inside a without probe corrupts occupancy bookkeeping
- where: src/layout/cell-packer.ts:126 (CellPacker.without)
- scenario: Reserve the first cell of a two-column packer, then call `without` on that block and use `place(1, 1)` in the documented probe. Placement takes the vacated cell. On return the same cell is taken twice in the count and the old cursor and search hints are restored. There is one occupied cell but `takenCount` is two. The temporary probe and block restoration should leave exactly the original occupancy.
- evidence: read
- severity: low
- size: function
- cause: probe reservations are not rolled back before restoring the block
- confidence: sure

## East and south resizing can move the opposite edge of a clamped window
- where: src/layout/desktop.ts:504 (resizeWindow)
- scenario: A 200 px wide window stored at x=350 shows at x=200 on a 400 px desktop with `clamp: 'all'`. Drag its east edge 50 px left. The resize saves width 150 and leaves stored x=350, so the next layout moves the window to x=250 and keeps the east edge at x=400. The west edge should stay at x=200 and the east edge should follow the pointer to x=350.
- evidence: read
- severity: medium
- size: function
- cause: resize persists size against the old requested origin
- confidence: sure

## A zero minimum lets edge resizing make the window unplaced
- where: src/layout/desktop.ts:203 (edgeRange)
- scenario: Move a pane with `minSize: { w: 0, h: 40 }` to a resizable desktop and drag its east edge to its west edge. Zero on an unconstrained axis is used by the pane in `src/react/palette-dock.test.tsx`. The desktop writes width zero, then its size reader marks the pane unplaced and removes every handle that could grow it again. The resize floor should agree with the smallest size desktop can place.
- evidence: read
- severity: medium
- size: line
- cause: resize permits a size the layout rejects
- confidence: sure

## A vertical-only drag can move a zoomed window horizontally
- where: src/layout/desktop-controls.ts:255 (unzoomForDrag)
- scenario: On a 400 px wide desktop, zoom a 100 px wide window with `drag: 'y'`, then move the pointer straight down at x=200. Desktop zeros the horizontal delta, but unzoom recalculates x as 150. The vertical-only setting should preserve the shown x while restoring the size.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts
- size: function
- cause: zoom restoration ignores the drag axis
- confidence: sure

## Zoom restoration uses the moved pointer to compute the original grip
- where: src/layout/desktop-controls.ts:255 (unzoomForDrag)
- scenario: Grab a 400 px zoomed title band at x=100 and make a 120 px first move to the right. Restoring the prior 100 px width uses a grip of 55% from x=220, shifting the window to x=165. The original 25% grip should be retained, putting the window at x=195.
- evidence: read
- severity: low
- fix: src/layout/desktop.ts
- size: function
- cause: the grip fraction is sampled after pointer movement
- confidence: sure

## A zero-sized viewport can make zoom strand a window with no controls
- where: src/layout/desktop-controls.ts:210 (dispatchControl)
- scenario: A headless host sets a viewport of width 0 while collapsed and sends a zoom click for a previously placed window. The zoom saves width 0. When the host restores its viewport, the window is still unplaced and no restore affordance exists. Zoom should avoid writing a size that cannot be placed.
- evidence: read
- severity: low
- size: line
- cause: viewport dimensions are persisted without checking placeability
- confidence: sure

## Desktop drops the live pointer before laying out its icon layer
- where: src/layout/desktop.ts:560 (compose)
- scenario: Wrap `warp(stripStrategy, [swell({ reach: 150, gain: 1.18 })])` in desktop and hover an icon using the host's pointer input. The icon never swells because the wrapper drops `pointer` before invoking the inner layout. It should pass the pointer through in the icon layer's coordinate frame, including when using the inner preview path.
- evidence: read
- severity: medium
- size: function
- cause: inner layout input omits the live pointer
- confidence: sure

## Mirroring the icon layer leaves sticky icons attached to the wrong edge
- where: src/layout/desktop.ts:322 (flipResult)
- scenario: Put a grid with a sticky first row under desktop with `iconFrom: 'bottom-left'` and scroll enough to bring additional icon rows into view above it. The original top row is now at the bottom, but its sticky inset still uses the leading edge, so scrolling cannot hold it at the mirrored bottom edge. Sticky seam insets are likewise copied without changing the edge they attach to.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/layout/sticky.ts
- size: design
- cause: geometry is reflected while sticky edge semantics are passed through
- confidence: sure

## Inner icon depth can put an icon above a desktop window
- where: src/layout/desktop.ts:578 (compose)
- scenario: Wrap a grid that gives its sticky corner icon z=4, then overlap that icon with a single desktop window. Desktop copies the icon's z=4 and gives the window z=1. A host stacking the returned rectangles ends up drawing the icon over the window, contrary to the desktop's icon-layer contract.
- evidence: read
- severity: medium
- size: function
- cause: unbounded inner depths enter the desktop window stack
- confidence: sure

## Iconifying a window drops its hide lock from strip seam policy
- where: src/layout/desktop.ts:371 (layers)
- scenario: Minimize a hide-locked window to an icon alongside another icon in an inner strip configured with neighbor resizing and `overshoot: 'hide'`. The projected icon lacks the lock, so the strip offers the protected icon as a hide target when the seam overshoots. Its seam should clamp on that side without arming a hide.
- evidence: read
- severity: low
- size: line
- cause: icon projection discards node locks
- confidence: sure

## The icon layer writes its page assignment to arriving desktop windows
- where: src/layout/desktop.ts:529 (desktopStrategy)
- scenario: Move a regular window carrying `placement.page: 2` into `desktopStrategy(pageStrategy(gridStrategy))`. The forwarded page hook sees the icons in `items` but the regular window in `ids`, so it rewrites the window's page to the icon page. Landing should forward only arrivals placed by the icon layer.
- evidence: read
- severity: low
- size: function
- cause: arrival IDs bypass the icon filter
- confidence: sure

## A full icon layer can reject an unrelated desktop window drop
- where: src/layout/desktop.ts:529 (desktopStrategy)
- scenario: Configure an inner grid with `maxItems: 1` and minimize two windows into icons. Drag a regular window in from another container. The grid rejects the two existing icons, and desktop uses that answer to reject the window drop even though its window layer could place the new window without requiring another icon slot.
- evidence: read
- severity: medium
- size: function
- cause: icon capacity gates arrivals in the window layer
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts
src/layout/desktop.ts

<!-- done: 16 findings, files read: 6 -->
