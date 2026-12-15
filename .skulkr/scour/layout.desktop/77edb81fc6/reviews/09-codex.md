## Shrinking a clamped move-locked window moves its opposite edge
- where: src/layout/desktop/dispatch.ts:106 (resizeWindow)
- scenario: In an all-clamped 300px-wide desktop, a 100px-wide window stored at x=250 displays at x=200. Lock its movement and drag the east edge 20px left. Dispatch writes width 80 while retaining the requested x, so layout moves the west edge to x=220 and the east edge stays at x=300. The permitted east resize should keep the west edge fixed and move the east edge, or be bounded where the move lock cannot be honored.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: trailing edge bounds ignore the clamped origin under lock.move
- confidence: sure

## A title control can cover an entire configured resize edge
- where: src/layout/desktop/layout.ts:166 (composeDesktop)
- scenario: Configure resizable: ['e'] and controls: ['close'] on a window at least 28px wide and exactly 22px tall. The between-corners control candidate has no insets and wins the tie with the inset candidate. The close button occupies the full 22px height at the right edge, covering all 6px of the east handle. The default renderer paints the click affordance after the resize affordance at that depth, so every press inside the visible east handle goes to Close.
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts
- size: function
- cause: between-corners packing ignores side edges through the band
- confidence: sure

## A depth click can trade a shaded window for an icon
- where: src/layout/desktop/dispatch.ts:156 (dispatchDesktop)
- scenario: Use desktopStrategy(gridStrategy) with minimize: 'icon', controls: ['depth', 'minimize'], and inner.maxItems: 1. In child order [open, minimized A, minimized B], A gets the icon slot and B shades in front of open. Clicking B's depth button moves B before open in childOrder. B now takes the icon slot and A becomes shaded. A stacking control should send B behind open without exchanging the two windows' presentation modes.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts, src/layout/desktop/place.ts
- size: design
- cause: window depth and icon-capacity precedence share child order
- confidence: sure

## A synchronous placement listener can leave a depth operation half applied
- where: src/layout/desktop/dispatch.ts:165 (dispatchDesktop)
- scenario: Give a cascaded front window lock.move so sending it behind requires holding its current x/y. A node.placementChanged listener unregisters that window in response to the holding write, for example when synchronizing the geometry change with an external window model. The listener runs synchronously inside write(). Dispatch then calls reorderInParent on the missing node and throws after the holding write and listener mutations have already happened. The depth commit should tolerate that the target disappeared during the notification and avoid running a stale reorder.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/store/move/reorder.ts
- size: design
- cause: notifying holding writes run between the guard and the reorder
- confidence: sure

## Resizing a neighboring icon overwrites a minimized window's restore size
- where: src/layout/desktop/strategy.ts:117 (desktopStrategy.dispatchAffordance)
- scenario: In a 300px desktopStrategy(stripStrategy) icon row, place two explicit icons with stored widths 100 and 136 followed by a minimized window whose full stored size is 240 × 160. Its icon takes the remaining 64px. The first redistribute seam names only the first icon, so desktop renders it. Drag the seam 20px right. Strip redistributes the 20px across both followers and returns a size patch for the minimized window based on its projected icon. Desktop forwards that patch to the real placement, overwriting the 240px width and dropping the 160px height. Restoring the window should recover its full size.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts, src/layout/desktop/place.ts
- size: function
- cause: forwarded proposals can write through the icon projection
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

<!-- done: 5 findings, files read: 8 -->

