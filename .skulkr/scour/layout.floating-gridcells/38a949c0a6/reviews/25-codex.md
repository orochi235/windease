## Switching from fill to corner snapping discards a resize-locked window's retained size
- where: src/layout/floating.ts:817 (floatingStrategy.reduce)
- scenario: Fill a tiled pane with a smaller floating window, set lock.resize on the window, and drag it out. The fill drag correctly keeps the filled dimensions in detachedSize. Switch the container's snap mode to corner and move the still-locked window. The first nonzero drag writes a replacement position without detachedSize, so the window jumps back to its original smaller dimensions even though the gesture may only move it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: corner drag drops retained dimensions
- confidence: sure

## A grid resize handle can resize a locked window snapped to the grid
- where: src/layout/floating.ts:543 (floatingStrategy.compose)
- scenario: Put a resizable two-column grid under floating with snap set to fill, fill a grid pane with a floating window, and then set lock.resize on the window. Drag a grid track seam that changes the filled pane's width. The forwarded seam lists only tiled panes in affects, so ContainerHost permits the gesture and the floating window changes width with its zone. The resize handle should be suppressed or the write refused because the locked window is among the panes it resizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forwarded resize effects omit dependent filled windows
- confidence: sure

## Dragging off a sticky pane corner starts from a different position than the drawn float
- where: src/layout/floating.ts:790 (floatingStrategy.reduce)
- scenario: In a 100px-high viewport over a 300px-high scrolling grid, anchor a 150px-high float to the top-left of its sticky first row with zero inset. At scroll y=200 the float is drawn at y=200 by the inherited sticky inset. Move the float upward by 20px. The reducer resolves the displaced pane's corner again and clamps the starting y to 150, then applies the delta, leaving the unsnapped float at y=130. The painted start at y=200 calls for y=180 before the normal free-position clamp, which would leave it at y=150.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag clamps the displayed anchor before applying travel
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts

<!-- done: 3 findings, files read: 5 -->
