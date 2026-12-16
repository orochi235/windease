## Resizing a clamped move-locked window can move its opposite edge
- where: src/layout/desktop/dispatch.ts:143 (resizeWindow)
- scenario: In a 300 px desktop with clamp 'all', a move-locked 100 px window stored at x=250 renders at x=200. Drag its enabled east edge 20 px left. The resize stores w=80 and leaves x=250, so layout renders x=220 and the dragged edge remains at x=300. The left edge should stay at x=200 and the east edge should reach x=280.
- evidence: read
- severity: medium
- size: function
- cause: skips preserving the displayed anchor under move lock for an explicitly positioned window
- confidence: sure

## Minimizing a window to an icon shifts move-locked cascade neighbors
- where: src/layout/desktop/dispatch.ts:236 (dispatchDesktop)
- scenario: With minimize 'icon' and room in the icon layer, minimize the first of two cascaded windows while the second has lock.move. Its displayed position jumps from (24,24) to (0,0) as the first window leaves the cascade. Moving or zooming the first window preserves the second window's position, and minimizing it through the same handle API should preserve that position too.
- evidence: read
- severity: medium
- size: function
- cause: minimize and restore bypass cascade position holds
- confidence: sure

## Raising a shaded icon fallback can move it on the desktop
- where: src/layout/desktop/strategy.ts:165 (hasImplicitPosition)
- scenario: Use minimize 'icon' with a full icon shelf, or with no inner strategy. A minimized window with no coordinates is displayed in the regular window cascade as a shade. Raise it above a later window while a ContainerHost is attached. The host skips holding its position because the float hook classifies it as an icon, so the shade jumps to the later cascade slot. A raise should change its paint depth while keeping its displayed position.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: static icon classification ignores shaded fallback geometry
- confidence: sure

## Reflected coincident seams retain their original slice order for pointer input
- where: src/layout/desktop/mirror.ts:57 (flipAffordance)
- scenario: A horizontal icon strip with a zero-width middle icon can emit two coincident resize seams split into two slices. With iconFrom 'top-right', the desktop reflects the slice rectangles but leaves their seamSlice indexes unchanged. AffordanceHandle computes each slice's grab offset using that index, so the first move targets a seam position displaced by one slice width. The hit padding also goes toward the adjacent slice instead of away from it.
- evidence: read
- severity: medium
- size: function
- cause: mirrors the painted slice without reversing its index on the resized axis
- confidence: sure

## Reflected Warp seams use the wrong distance to arm a hide or destroy
- where: src/layout/desktop/mirror.ts:67 (flipAffordance)
- scenario: Wrap a Warp-transformed strip with overshoot 'hide' in a right-origin desktop, using regular icon children. With a seam closer to one limit, Warp emits unequal buryTravel.min and buryTravel.max. The desktop swaps which child belongs to each end but leaves the physical travel distances attached to their old ends. Dragging past the nearer limit can require the farther limit's travel before hide arms, while dragging toward the farther limit can arm early.
- evidence: read
- severity: medium
- size: line
- cause: reflected bounds and victims leave directional bury travel unswapped
- confidence: sure

## A bottom-origin desktop leaves perspective grid seam bands at their old rows
- where: src/layout/desktop/mirror.ts:62 (flipAffordance)
- scenario: Apply a perspective Warp pass to a desktop that wraps a tracked grid of icons with iconFrom 'bottom-left'. The desktop reflects the column seam's rectangle and the icon rows, but the grid's row-band geometry stays at the top-origin coordinates. Warp uses those bands to split and position the column handle by row, so with padding, short occupied rows, or unequal row heights the handle segments do not follow the reflected rows.
- evidence: read
- severity: low
- size: function
- cause: grid seam band rectangles bypass the vertical reflection
- confidence: sure

## Depth toggles overwrite an explicit position written by a reorder listener
- where: src/layout/desktop/dispatch.ts:220 (dispatchDesktop)
- scenario: Put a move lock on the front of two cascaded windows. In a node.reordered listener, have the host explicitly set that window's coordinates in response to its new order. Clicking its depth control performs setChildOrder, which runs the listener, then applies the precomputed coordinates from before the reorder over the listener's explicit update. The hold should apply only while the window still needs its implicit position preserved.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: precomputed placement holds survive synchronous changes to the held placement
- confidence: sure

## Mirrored icon windows get resize hit padding on the inside edge
- where: src/layout/desktop/mirror.ts:57 (flipAffordance)
- scenario: Use desktopStrategy(desktopStrategy()) with a regular icon item and enable west-edge resize in the inner desktop. Under iconFrom 'top-right', the visible west handle is mirrored onto the icon window's right edge. The React hit-area code still recognizes its ID as a west edge and extends the hit box to the left, into the window, leaving the expected outside grip area on the right inert.
- evidence: read
- severity: low
- fix: src/react/affordance-hit.ts
- size: design
- cause: resize edge direction is inferred from the unreflected dispatch ID
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts
<!-- done: 8 findings, files read: 8 -->
