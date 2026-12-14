## Dragging a zoomed shade can leave the pointer outside its title band
- where: src/layout/desktop-controls.ts:301 (unzoomForDrag)
- scenario: Configure draggable windows with zoom and minimize controls, a 12 px shade height and the default 22 px handle size. Zoom a window whose original height is 80 px, shade it, then drag from 9 px inside the shaded band. Restoring its original size leaves it shaded, so its band is still 12 px tall. The drag offsets the window by 16.5 px instead of 9 px and puts the pointer below the band.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: restored grip uses unshaded height
- confidence: sure

## Narrow windows lose every title control when both top resize corners are active
- where: src/layout/desktop-controls.ts:173 (controlAffordances)
- scenario: Give a 24 × 80 px window a close control and `resizable: true`, with the default 6 px edge size and 22 px title band. The two top resize corners are each 12 × 12 px, so their widths exhaust the entire band in the control calculation. The close button disappears from pointer and keyboard access even though the band has 10 px of height below the corners for a smaller control.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts, src/layout/desktop/resize.ts
- size: function
- cause: corner width reserved across full band height
- confidence: sure

## Title controls cover the entire north resize handle on a compact window
- where: src/layout/desktop-controls.ts:172 (controlAffordances)
- scenario: Give a 60 × 80 px window `controls: ['close', 'minimize', 'zoom']` and `resizable: true`, leaving title dragging off. With default sizes, the top corners reserve 12 px at each end and the three 12 px buttons fill the remaining x range from 12 to 48 px. That range is exactly the north resize handle, whose top 6 px lie behind the buttons in the React hit order. A pointer can no longer resize that edge by itself.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: controls reserve corners but overlap the live north edge
- confidence: sure

## A title drag can overwrite a host resize made after zoom
- where: src/layout/desktop-controls.ts:279 (unzoomForDrag)
- scenario: Use a store with `throttle: { notifyMs: 250 }`, zoom a 100 px wide window to 400 px, and let that publish. Have the host patch its width to 200 px, then drag the title band before publication. The drag reads the published item, still at 400 px with a matching zoom record, and writes back the original 100 px size. The zoom click path reads truth and would already treat the 200 px window as unzoomed. The drag should preserve the latest width.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: zoom detection on drag reads published placement
- confidence: sure

## Ignored-option diagnostics lose active blockers in a precedence chain
- where: src/layout/config-check.ts:320 (checkKeys)
- scenario: Register a custom strategy with four precedence levels. A profile overrides a template, a template overrides a preset, and an active preset overrides an explicit gap. Declare those three relationships with `ConfigConflict` and supply all four options. Profile disables template, leaving preset active, so gap is ignored. The checker marks preset suppressed just because template is present, then emits only the template diagnostic and misses the ignored gap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suppression computed from raw presence before filtering inactive blockers
- confidence: sure

The frozen commit has no `src/layout/desktop.ts`. Its implementation is split across `src/layout/desktop/`, which I consulted for call context.

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 5 findings, files read: 5 -->
