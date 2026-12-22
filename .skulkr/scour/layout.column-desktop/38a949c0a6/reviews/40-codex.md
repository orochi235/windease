## A short title band hides part of the north resize handle even when the controls have clear space below it
- where: src/layout/desktop-controls.ts:247 (controlAffordances)
- scenario: Use a 100 × 40 desktop window with controls ['close', 'zoom'], drag false, resizable ['n'], edgeSize 10, and handleSize 10. The north handle occupies the whole 100 × 10 band. The first fallback places both 10 × 10 controls directly over its last 20 pixels because the remaining 80 pixels pass the grip check. The clear-space fallback could place both immediately below the resize handle, as it already does for the 20-pixel-wide case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlapping fallback precedes clear-body placement
- confidence: sure

## Dragging a resize-locked zoomed window can change its dimensions
- where: src/layout/desktop-controls.ts:367 (unzoomForDrag)
- scenario: Zoom a window in an 800 × 600 desktop, shrink the viewport to 600 × 400, then set the window's resize lock while leaving move unlocked. The zoomed geometry follows the viewport. Dragging the title band skips restoration under the resize lock but changes x/y, which makes zoomOf reject the record. The window jumps back to the stored 800 × 600 extent during a move that should preserve its displayed 600 × 400 size.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts, src/layout/desktop/place.ts
- size: design
- cause: moving invalidates the active zoom even when resize is locked
- confidence: sure

## Malformed grid track lists trigger false ignored-option warnings
- where: src/layout/config-check.ts:238 (hasValidValue)
- scenario: Set grid config to { tracks: { cols: 3 }, maxCols: 2, orientation: 'wide' }, using a scalar for the documented track array. The conflict checker treats the scalar as active and says maxCols and orientation are ignored. The grid only reads a nonempty array there and still uses the supplied cap and orientation. The checker should diagnose the malformed list without claiming it overrides those options.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: function
- cause: dotted conflict paths into opaque object fields treat any scalar as active
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts
<!-- done: 3 findings, files read: 6 -->
