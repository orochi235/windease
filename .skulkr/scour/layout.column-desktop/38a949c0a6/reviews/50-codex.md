## Shading a clamped zoomed window can make the Zoom control forget the original size
- where: src/layout/desktop-controls.ts:190 (zoomOf)
- scenario: Use a desktop with clamp 'all' and the Zoom and Minimize controls. Zoom a window whose max height is 100px in a 300px viewport, lock resize, drag the zoomed window down to y=200, then unlock resize. Shrink the viewport to 180px. The zoomed window now shows at y=80. Minimize keeps the shade at y=80 by writing that coordinate and saving y=200 in shadePosition. The zoom record still says y=200, so zoomOf rejects it and the shade's Zoom button starts a new zoom. Restoring after that returns to the 100px zoom size instead of the original window size.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: shade position holds override the coordinates used to recognize zoom
- confidence: sure

## Flat object conflict paths miss empty arrays that deliberately override defaults
- where: src/layout/config-check.ts:258 (hasValidValue)
- scenario: A custom strategy declares a self-validated options object with configSpec { title: 'object', minimizable: 'boolean' } and an ignored conflict for minimizable when title.controls is set. Its layout treats any supplied control list as authoritative, including [] for no buttons. With { title: { controls: [] }, minimizable: true }, layout suppresses the minimize button, but checkStrategyConfig reports no ignored option. A nonempty list triggers the warning, as does an empty list with a dedicated listOf schema.
- evidence: read
- severity: low
- size: function
- cause: untyped object paths assume every empty list is inactive
- confidence: sure

## An intrinsic-width change while zoomed shifts the restored drag grip
- where: src/layout/desktop-controls.ts:449 (unzoomForDrag)
- scenario: A desktop window with hints.sizing.w set to 'content' is 160px wide when zoomed. Its content is replaced while zoomed and ContainerHost.setNaturalSize reports the new intrinsic width of 240px. Drag from the center of the 400px zoomed title band. The unzoom positions the window 80px left of the pointer using the saved width, then clears the zoom size and renders it 240px wide, so its center is 40px to the right of the pointer. The next pointer move corrects the error with a visible jump.
- evidence: read
- severity: medium
- size: function
- cause: drag anchoring uses a historical intrinsic width while placement uses the current measurement
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 6 -->
