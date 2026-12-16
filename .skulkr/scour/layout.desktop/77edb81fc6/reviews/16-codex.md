## East and south resizes can move a clamped window with `lock.move`
- where: src/layout/desktop/dispatch.ts:136 (resizeWindow)
- scenario: With `clamp: 'all'` in a 300px-wide desktop, a move-locked window stored at x=200 with width 180 shows at x=120. Drag its east edge 40px left. The patch changes width to 140 but keeps the stored x=200, so layout moves the left edge to x=160 and the east edge stays at x=300. The left edge should stay at x=120 while the east edge follows the pointer to x=260.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: locked resize reuses the pre-clamp position
- confidence: sure

## Minimizing one window to an icon moves other move-locked windows
- where: src/layout/desktop/dispatch.ts:233 (dispatchDesktop)
- scenario: In a shelf-backed desktop with `minimize: 'icon'`, place two windows without explicit coordinates and move-lock the second. They cascade at (0,0) and (24,24). Click minimize on the first and it leaves the cascade, moving the locked second window to (0,0). Its on-screen position should stay fixed, as it does when a zoom removes a window from the cascade.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: minimize bypasses cascade preservation when changing layers
- confidence: sure

## Mirrored coincident strip seams use the wrong pointer origin
- where: src/layout/desktop/mirror.ts:57 (flipAffordance)
- scenario: Wrap a horizontal strip in a top-right desktop, enable stepped resizing, and use a zero-width middle icon so two strip seams coincide. The strip splits the hit band into two slices. The desktop reflects each slice's rectangle while leaving its slice index unchanged. AffordanceHandle uses that index when computing the grab offset, so the reflected drag feeds the inner strip an absolute target displaced from the logical seam. Near a step boundary the seam snaps at the wrong pointer position. The slice index should reverse with the axis.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unreflected seam slice index
- confidence: sure

## An ordinary window's depth toggle can exchange which minimized window is an icon
- where: src/layout/desktop/dispatch.ts:184 (dispatchDesktop)
- scenario: In a desktop wrapping a grid capped at one icon, let child order be an ordinary window A, minimized B, and minimized C. B gets the icon slot and C falls back to a shade. Click A's depth control. C is treated as A's front peer and included in the order permutation, which produces C, B, A. C takes B's icon slot and B becomes a shade. Changing A's depth should preserve the icon layer's order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shaded icon candidates participate in the window-only permutation
- confidence: sure

## An icon restore button can capture a click through a foreground window
- where: src/layout/desktop/layout.ts:125 (composeDesktop)
- scenario: Use a shelf icon layer with one minimized window and one open window overlapping its icon. The shelf emits no affordances and places the icon at z=0. Desktop sets the foreground window at z=1 before appending the icon's restore button. The React binding gives the button a minimum z-index of 1 and renders it after the foreground window, so clicking the foreground window over the icon can restore the obscured window. The foreground window should stack above the restore hit area.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: window depth computed before adding restore affordances
- confidence: sure

## Mirroring a warped icon layer uses the opposite endpoint's bury distance
- where: src/layout/desktop/mirror.ts:69 (flipAffordance)
- scenario: Use a warped horizontal strip with bury enabled as a top-right desktop's icon layer. Pick a seam nearer one endpoint than the other, so Warp emits different `buryTravel.min` and `buryTravel.max` distances. Desktop reflects the bounds and swaps the victims, but leaves the distances unchanged. AffordanceHandle reads the old distance for the reflected endpoint, so a pointer push toward the farther end can arm burial before it reaches the clamp. The two distances should exchange along with the endpoints.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unreflected per-endpoint pointer travel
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

<!-- done: 6 findings, files read: 8 -->
