## Automatic column widths can send cards to a second page even when all fit on the first
- where: src/layout/column.ts:106 (columnStrategy.layout)
- scenario: Use `pageStrategy(columnStrategy)` in flowed mode with a 330×60 body, no gap, default sorting, and five 60px-tall cards of widths 110, 110, 80, 20 and 10. Two cards fit in 110px columns. Four cards need 17 tracks but get only 16 at the 20px column width. The pager stops on that refusal and puts only two cards on the first page. All five fit exactly in 33 tracks at the 10px column width. Default masonry violates the prefix rule the pager relies on even with the cards ordered directly and sorting off.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: design
- cause: each prefix derives its own column width
- confidence: sure

## Restoring an unmoved cascade shade leaves its temporary coordinates in placement
- where: src/layout/desktop-controls.ts:44 (restoreShadePosition)
- scenario: With `clamp: 'all'` and a 300px-high desktop, put a 300px-tall window second in the default 24px cascade, with neither coordinate stored. It shows at (24, 0). Minimizing would show the shorter shade at (24, 24), so dispatch holds (24, 0) by writing both coordinates. It saves no shade record because the original window had no explicit position. Restore without moving the shade and grow the desktop to 400px high. The window stays at (24, 0) and no longer takes a cascade slot. It should be back at its implicit (24, 24) slot, leaving the following cascade slots intact.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: design
- cause: shade position records cannot represent an implicit position
- confidence: sure

## Shading a moved zoomed window can make Zoom overwrite its original restore size
- where: src/layout/desktop-controls.ts:167 (zoomOf)
- scenario: Zoom a 150×90 window in a 400×300 desktop with `clamp: 'bar'`, then use the title band to move it down to y=100 under `lock.resize`. That move updates the zoom record and the window stays zoomed. Unlock resizing, switch to `clamp: 'all'` and minimize. The full window was clamped to y=0, so minimizing holds the shade at y=0 and records the prior y=100 separately. `zoomOf` compares the temporary shade position with the zoom record's y=100 and treats the shade as unzoomed. Pressing Zoom now overwrites the record with a prior size of 400×300, losing the original 150×90 size. The temporary shade hold should preserve the window's Zoom restore action.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: zoom ownership ignores a temporary shade position
- confidence: sure

## Zooming from shade loses the content measurement used to restore the drag grip
- where: src/layout/desktop-controls.ts:395 (dispatchControl)
- scenario: Shade a content-height window whose fixed 150px width produces a 48px natural height. Press Zoom on the shade, then let the host report the height at the zoomed width as 16px, as can happen when text wraps. Drag the title band from halfway down its 32px band. Since the shade-to-zoom path saved no displayed size, `unzoomForDrag` uses the 16px zoom-width measurement and anchors 8px below the top. When the restored 150px width measures again, the band is 32px tall and the pointer is no longer halfway down it. The shade-to-zoom path should preserve the unshaded content extent for drag restore.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: zoom skips all extent capture when the window is shaded
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 6 -->
