## Fixed columns can place multiple tiles at the same coordinates when gaps exceed the viewport
- where: src/layout/column.ts:130 (columnStrategy.layout)
- scenario: Resize a masonry container with `cols: 6`, `gap: 12` and three 8×8 tiles to 30px wide. The columns shrink to zero, so each tile takes two logical columns; the runs start at columns 0, 2 and 4, but the latter two both clamp to x=22 at y=0. The tiles should remain disjoint as the viewport narrows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: logical column runs and clamped tile coordinates disagree when the configured gaps cannot fit
- confidence: sure

## Config diagnostics can throw while describing an invalid option
- where: src/layout/config-check.ts:213 (checkKeys)
- scenario: Pass a bigint from an application settings model to a string-enum option such as desktop `clamp`. The public config bag accepts it, the enum check rejects it, and `JSON.stringify` throws instead of returning the diagnostic. The list diagnostic branches have the same failure and also throw on circular objects.
- evidence: read
- severity: low
- fix:
- size: function
- cause: diagnostics serialize arbitrary unknown values without a safe fallback
- confidence: sure

## Config diagnostics treat inherited object properties as declared fields
- where: src/layout/config-check.ts:162 (checkKeys)
- scenario: Pass a desktop config read from JSON with an extra `constructor` key. The checker reads the inherited Object constructor from the spec and emits an invalid type diagnostic referring to that function instead of reporting an unknown option.
- evidence: read
- severity: low
- fix:
- size: line
- cause: field lookup includes the spec prototype
- confidence: sure

## Dragging a zoomed window vertically can change its horizontal position
- where: src/layout/desktop-controls.ts:256 (unzoomForDrag)
- scenario: Set `drag: 'y'` on a 200px-wide window, zoom it in a 600px-wide desktop, then drag straight down from x=300. Dispatch filters out dx, but the unzoom calculation writes x=200. A vertical-only drag should keep the shown x coordinate while restoring the size.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts
- size: function
- cause: pointer anchoring during unzoom bypasses the configured drag axis
- confidence: sure

## Dragging a window to a zero minimum size makes it impossible to resize back
- where: src/layout/desktop.ts:203 (edgeRange)
- scenario: Give a resizable desktop window `hints.minSize: { w: 0, h: 40 }`, the same zero-width floor used by the ContentSizing story for panes. Drag the east edge to the west edge. The desktop writes `size.w: 0`, then its size reader rejects the window and layout withdraws every handle. The resize floor should leave the window reachable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the resize range allows a size rejected by the placement pass
- confidence: sure

## Resizing a wrapped cascade window can move the edge the user is holding fixed
- where: src/layout/desktop.ts:503 (resizeWindow)
- scenario: In a 300px-wide desktop with `wrap: true` and the default cascade, a second unpositioned window 290px wide wraps to x=0. Shrink it to 270px from the east edge. Dispatch writes only its new width, so the next layout finds it now fits in cascade slot 1 and moves its west edge to x=24. The west edge should stay at x=0 during the resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an east or south resize leaves the window's position dependent on its new dimensions
- confidence: sure

## Resizing a minimized icon can resize the underlying window instead
- where: src/layout/desktop.ts:371 (layers)
- scenario: Wrap a resizable strip with desktop and minimize a window into the icon row. The strip's resize affordance updates the window's real `placement.size`, but the next icon layout discards that size and uses the configured icon size again. Restoring the window reveals the unintended size change. The equivalent grid span handle writes a span the icon projection also discards.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: forwarded affordances mutate placement fields that the icon projection hides
- confidence: sure

## Resizing a grid track in the nested icon config writes to the wrong config bag
- where: src/layout/desktop.ts:683 (desktopStrategy.dispatchAffordance)
- scenario: Use `desktopStrategy(gridStrategy)` with resizable pixel tracks under `config.inner`. Drag a track seam. Grid receives the nested options but writes `tracks` to the desktop's top-level config. The desktop continues reading the original nested tracks, so the seam stays put.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts, src/layout/grid.ts
- size: design
- cause: forwarding translates config reads but leaves writes addressed to the outer container
- confidence: sure

## Sticky icons can stack in front of desktop windows
- where: src/layout/desktop.ts:578 (desktopStrategy compose)
- scenario: With `desktopStrategy(gridStrategy)`, put a sticky icon and the first window at the same corner. The icon retains grid's z=2 or z=4 and overlays the window at z=1, despite the icon layer belonging behind the windows. Inner affordances can also retain a depth above the window.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent inner and outer stacking ranks share the same range
- confidence: sure

## Mirroring an icon layer leaves sticky items anchored to the wrong edge
- where: src/layout/desktop.ts:324 (flipResult)
- scenario: In a bottom-left desktop icon grid that overflows upward, mark an icon `sticky: 'y'`. The icon's rect mirrors to the bottom, but its inset still tells the host to pin at the top when scrolling. Scrolling up to see earlier content can take the icon out of view instead of sticking it to the bottom. Sticky seam insets also retain their original edge.
- evidence: read
- severity: low
- fix: src/layout/sticky.ts, src/layout-types.ts
- size: design
- cause: placement and seam rectangles are mirrored while sticky insets retain leading-edge semantics
- confidence: sure

## A regular window can reserve a phantom icon cell during a drop preview
- where: src/layout/desktop.ts:572 (desktopStrategy compose)
- scenario: Enable cell drops on a desktop wrapping grid and drag a regular window over a free icon cell. The window stays in the desktop window layer, but the wrapper still gives the grid the cell preview. Grid constructs a synthetic item for the missing source ID. The desktop overwrites that rect with the window rect, but the icon pass has still reserved a cell and can report overflow or suppress its resize handles for a preview that does not apply to it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the icon pass receives a cell preview for a source owned by the window pass
- confidence: sure

## Desktop config validation drops the inner strategy's conflict rules
- where: src/layout/desktop.ts:645 (desktopStrategy)
- scenario: Wrap column and configure both `cols: 3` and `columnWidth: 100`, either flat or together under `inner`. Standalone column reports the mutually exclusive keys. Desktop accepts both silently and the column pass ignores `columnWidth`.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts, src/layout/config-check.ts
- size: design
- cause: the composite carries the inner field spec without carrying its conflict rules
- confidence: sure

## Minimizing can remove the only restore control
- where: src/layout/desktop.ts:586 (desktopStrategy compose)
- scenario: Wrap a grid with `maxItems: 1`, occupy its slot with an icon, and minimize a normal window using `minimize: 'icon'`. It is removed from the window layer, the full grid returns it unplaced, and no restore affordance is emitted. Using the built-in controls alone, the user cannot get the window back.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: iconification commits before accounting for whether the icon layer can display a restore target
- confidence: sure

## Move-locked windows advertise left and top resize ranges that cannot be used
- where: src/layout/desktop.ts:263 (resizeAffordances)
- scenario: Enable desktop resizing and set `lock.move` on an otherwise resizable window. Its west and north handles still advertise a live range and receive keyboard focus, but dispatch refuses every change on those edges. The handles should report the same permitted travel as dispatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: range generation ignores the move lock applied during dispatch
- confidence: sure

## Sparse grid reservations allocate storage for all preceding empty rows
- where: src/layout/cell-packer.ts:56 (CellMask.write)
- scenario: Import a sparse worksheet into the documented explicit grid-cell API. With 4,096 columns and a single item at row 999,999, reserving that item allocates about 488 MiB of occupancy data even though there is no other item and no collision to check. Relayout repeats the allocation and can exhaust memory. Occupancy should depend on the rows with reservations.
- evidence: read
- severity: low
- fix:
- size: design
- cause: dense row-indexed storage for sparse explicit reservations
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts
src/layout/desktop.ts
<!-- done: 15 findings, files read: 6 -->
