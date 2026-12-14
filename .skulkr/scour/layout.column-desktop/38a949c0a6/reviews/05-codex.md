## Column diagnostics say justification is ignored when the layout still uses it
- where: src/layout/column.ts:81 (columnStrategy)
- scenario: A host uses cols: 0 to select auto column count and justify: 'end'. With 60px items in a 100px viewport, fixedCount rejects zero and layout uses the 40px leading offset, but the checker says justify is ignored because cols is a finite number. The diagnostic should agree with the branch the strategy takes.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: conflict rule tests type instead of active column mode
- confidence: sure

## Config conflicts miss declared keys that contain a period
- where: src/layout/config-check.ts:141 (hasValidValue)
- scenario: A custom strategy declares flat keys 'pane.width' and 'pane.count' as numbers and an exclusive conflict naming them. A config with both keys passes field validation and produces no conflict because conflict validation looks for a nested pane object. The same declared keys should be recognized by both checks.
- evidence: read
- severity: low
- fix:
- size: function
- cause: conflict lookup interprets periods only as nesting
- confidence: sure

## Shrinking a wrapped cascaded window from the right can move its left edge
- where: src/layout/desktop.ts:544 (resizeWindow)
- scenario: On a 400px-wide desktop with wrap and cascade: 30, the second unsited window is 380px wide and wraps to (0, 0). Drag its east edge 30px left. The handler stores w: 350 with no position, so the next layout puts it at (30, 30), where it now fits the second cascade slot. The west edge should stay at x: 0 and the top should stay at y: 0.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: displayed origin left implicit on an east or south resize
- confidence: sure

## Mirrored icon seams lose the pointer's grab offset
- where: src/layout/desktop.ts:375 (flipEvent)
- scenario: Use a desktop with iconFrom: 'top-right' and an inner horizontal strip with stepped resizing. Grab a seam off-center within its hit area. The desktop reflects the point and drops grabOffset, so the strip rounds the reflected pointer rather than the reflected seam center. Near a step midpoint this can resize to the wrong step. The offset should reach the strip with its horizontal sign reversed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mirrored event rebuilds an incomplete payload
- confidence: sure

## Mirrored icon strategies receive different layout pointer coordinates during dispatch
- where: src/layout/desktop.ts:375 (flipEvent)
- scenario: A pointer-driven warp around a resizable inner strategy under iconFrom: 'top-right' lays out with a pointer at x: 360 when the host pointer is x: 40 in a 400px viewport. Affordance dispatch passes layoutPointer.x: 40 through, so warp inverts the gesture using a different pointer than the one that produced the displayed geometry. Layout and dispatch should use the same inner coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: only the pointer inside the drag payload is mirrored
- confidence: sure

## Mirroring a stack icon layer leaves its advertised tab rectangles behind
- where: src/layout/desktop.ts:354 (flipResult)
- scenario: Wrap a stack configured with stacked tabs along the top in a desktop configured with iconFrom: 'bottom-left'. The icon layer's body and affordances are reflected, but bandY and tabY remain in the original top coordinate frame. A host drawing tabs from the documented channels places them on the opposite edge from the reflected header.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: geometric channels are forwarded in the inner coordinate frame
- confidence: sure

## An iconified window left in shade fallback loses its configured zoom control
- where: src/layout/desktop.ts:702 (compose)
- scenario: Configure a one-slot icon grid, minimize: 'icon', and controls: ['minimize', 'zoom']. With a permanent icon occupying the slot, minimizing a window shades it in place and removes Zoom. The same shaded window has Zoom when there is no icon layer, and Zoom can unshade it. The icon-capacity fallback should provide the configured zoom action too. Dispatch would also need to resolve the fallback window's displayed rectangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback windows excluded from both zoom rendering and geometry lookup
- confidence: sure

## Dragging a projected icon changes where the restored window opens
- where: src/layout/desktop.ts:647 (compose)
- scenario: An inner desktop configured with drag: true receives a minimized window as a projected icon. Its title-band drag affordance is forwarded, so dragging the icon writes x/y on the original node. Restoring the window opens it at the icon's dragged position instead of its pre-minimize position. The drag also clears any carried zoom record because the projection removed the size needed to recognize it. An inner icon move should preserve the real window's saved geometry.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: projected icons retain the real window's geometry keys and accept inner drag writes
- confidence: sure

## A resize can overwrite a move-locked window's saved position
- where: src/layout/desktop.ts:548 (resizeWindow)
- scenario: A desktop with clamp: 'all' shrinks from 700px to 400px wide. A move-locked window stored at x: 350 is 200px wide and displays at x: 200. Drag only its south edge to change height. The handler persists x: 200 even though neither horizontal edge moved. When the desktop grows back to 700px, the window stays at x: 200 instead of returning to its saved x: 350.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize writes both clamped coordinates even on a locked orthogonal axis
- confidence: sure

## Files read
src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts
src/layout/desktop.ts

<!-- done: 9 findings, files read: 6 -->
