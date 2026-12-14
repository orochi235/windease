## Fixed columns can place masonry items on top of each other
- where: src/layout/column.ts:130 (lowestRun)
- scenario: With a 100px-wide viewport, four fixed columns, a 60px gap and two 55px-wide cards, each card reserves two columns. The second starts in column 2 at logical x=120, then gets clamped to x=45. Both cards occupy the first row and overlap by 10px. Cards should occupy disjoint space even when the viewport shrinks below the requested total gap.
- evidence: read
- severity: medium
- size: function
- cause: x clamping changes the occupied geometry after column selection
- confidence: sure

## Inherited properties bypass the unknown config key check
- where: src/layout/config-check.ts:162 (checkKeys)
- scenario: A config loaded from JSON with an own "__proto__" key containing an empty object is accepted by a strategy whose spec never declares the key. Lookup returns Object.prototype and validates it as a nested spec. The unknown key should get the same diagnostic as any other undeclared key.
- evidence: read
- severity: low
- size: line
- cause: spec lookup accepts inherited properties
- confidence: sure

## Nested config validation drops the inner strategy's conflicts
- where: src/layout/config-check.ts:206 (checkKeys)
- scenario: Configure desktopStrategy(columnStrategy) with inner: { cols: 3, columnWidth: 100 }. The checker accepts both fields even though the column strategy declares them mutually exclusive and discards columnWidth. The nested config should report the same conflict as the standalone strategy.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: nested specs retain field types but lose conflict metadata
- confidence: sure

## An east-edge resize can move a wrapped window's west edge
- where: src/layout/desktop.ts:504 (resizeWindow)
- scenario: In a 400px-wide desktop with wrap and the default 24px cascade, an unpositioned second window 390px wide wraps to x=0. Drag its east edge left by 30px. Only width is stored, so the new 360px width fits the original cascade slot and the window jumps to x=24 and y=24. The west edge should stay at x=0 and the east edge should follow the drag to x=360.
- evidence: read
- severity: medium
- size: function
- cause: resizing leaves the displayed origin dependent on the new size
- confidence: sure

## Dragging a zoomed window on the y axis also moves it horizontally
- where: src/layout/desktop-controls.ts:255 (unzoomForDrag)
- scenario: Zoom a 200px-wide window in a 400px-wide desktop configured with drag: 'y'. Start a vertical pointer drag at x=200. Dispatch zeroes dx, but restore-on-drag writes x=100. The window should retain its shown x during a y-only gesture.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts
- size: function
- cause: pointer anchoring ignores the configured drag axis
- confidence: sure

## Unzooming by drag shifts the pointer's grip when the first move has horizontal travel
- where: src/layout/desktop-controls.ts:255 (unzoomForDrag)
- scenario: Press x=100 on a zoomed 400px-wide window and make the first pointer move to x=140. If the normal width is 200px, the pressed quarter of the band should remain under the pointer, giving x=90. The restore uses the post-move fraction of the stationary zoomed band, giving x=70 and changing the grip to 35 percent.
- evidence: read
- severity: medium
- fix: src/layout/desktop.ts
- size: function
- cause: the current pointer is measured against the pre-move band
- confidence: sure

## Mirrored icons stick to the original viewport edge
- where: src/layout/desktop.ts:322 (flipResult)
- scenario: Wrap a scrolling grid whose first icon has sticky: 'y' and set iconFrom: 'bottom-left'. Layout mirrors the icon to the bottom and the grid's overflow to the top, but the icon and its seam retain top-edge sticky insets. While scrolling to rows above, the first icon can scroll out below the viewport instead of staying at the mirrored bottom edge.
- evidence: read
- severity: medium
- fix: src/layout/sticky.ts, src/layout-types.ts
- size: design
- cause: mirroring leaves leading-edge sticky metadata unchanged
- confidence: sure

## A sticky minimized icon scrolls away from its restore button
- where: src/layout/desktop.ts:587 (compose)
- scenario: Minimize a window with placement.sticky: 'y' into a scrolling inner grid from the default top-left corner. The minimized icon carries its sticky placement flag into the grid, so it stays visible when scrolled. Its restore affordance keeps scrolling with the original cell, leaving the visible icon without its restore hit target.
- evidence: read
- severity: medium
- size: line
- cause: restore affordance omits the icon's sticky inset
- confidence: sure

## Inner grid icons and seams can stack above desktop windows
- where: src/layout/desktop.ts:578 (compose)
- scenario: Put a sticky icon in desktopStrategy(gridStrategy) and overlap it with the first ordinary window. The grid raises its sticky icon to z=2 and its track seams to z=3. Desktop preserves those depths while the window receives z=1, so parts of the icon layer cover the window and can intercept its gestures. The desktop promises that windows stack above their icons.
- evidence: read
- severity: medium
- size: function
- cause: inner and desktop depths share a range without layer separation
- confidence: sure

## The outer desktop intercepts controls belonging to an inner desktop
- where: src/layout/desktop.ts:144 (isOwnAffordance)
- scenario: Use desktopStrategy(desktopStrategy()) with outer minimize: 'icon' and inner controls: ['zoom']. A minimized outer window reaches the inner desktop as a shaded window and gets a zoom button. Clicking it routes to the outer desktop, which cannot find a shown window for that id because it is in the icon layer. The handler for the layer that drew the button should receive the click.
- evidence: read
- severity: low
- size: design
- cause: affordance ownership is based on a shared prefix
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts
src/layout/desktop.ts

<!-- done: 10 findings, files read: 6 -->
