## Minimizing a wrapped cascade window can permanently remove it from the cascade
- where: src/layout/desktop/dispatch.ts:130 (holdMinimizedWindows)
- scenario: In a 300px-tall desktop with wrap enabled and the default cascade, put a 290px-tall implicit window second. It wraps to (0,0). Minimizing makes its 28px shade fit the second cascade slot, so dispatch writes explicit (0,0) to keep it in place. The restore record is skipped because the original window had no coordinates. Restore the window and grow the desktop to 400px tall. It stays at (0,0) instead of resuming its second cascade slot at (24,24).
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop-controls.ts
- size: function
- cause: temporary shade holds record only fully explicit positions
- confidence: sure

## A shaded window reorder can be previewable but refused by admission
- where: src/layout/desktop/strategy.ts:226 (desktopStrategy)
- scenario: Use desktopStrategy(gridStrategy) with minimize 'icon' and inner maxItems 1. An explicit icon fills the slot, and a minimized window appears as a shade. Reorder the shade across an open window while keeping the explicit icon first. Desktop layout marks the proposed order as a valid preview of the shade, while canAccept sends both icon candidates to the grid, which refuses the same-parent reorder because the shade still does not get a grid cell.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts
- size: function
- cause: admission omits the resident shade fallback recognized by preview
- confidence: sure

## Resizing a controlled window can silently drop its placement callback
- where: src/layout/desktop/dispatch.ts:169 (withCascadeHolds)
- scenario: Use a 300px-wide desktop with wrap and east resize enabled. Give the first window width 100 and the second width 290, with both positions implicit. The second window wraps to (0,0). Register a placement controller on it and set lock.move. Shrink its east edge by 20px. Dispatch adds x = 0 and y = 0 to hold the displayed corner and marks the single proposal atomic. The host aborts atomic proposals for controlled children, so the controller never gets the new width.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: a single placement patch is marked atomic despite already carrying its position hold
- confidence: sure

## Minimizing a window drops its kind from the icon strategy's input
- where: src/layout/desktop/place.ts:57 (projectIcon)
- scenario: Give a panel kind 'document' and use an inner icon strategy that reads LayoutItem.kind to put documents and tools in separate rows. A panel marked icon explicitly arrives with its kind, but minimizing that same panel into the icon layer sends kind as undefined and puts it in the fallback row.
- evidence: read
- severity: low
- fix: src/layout/desktop/place.ts
- size: line
- cause: icon projection selectively copies fields and omits kind
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize-edge.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 4 findings, files read: 9 -->
