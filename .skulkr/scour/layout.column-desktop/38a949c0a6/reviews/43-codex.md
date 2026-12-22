## A move-only drag changes a resize-locked zoomed window's displayed size
- where: src/layout/desktop-controls.ts:367 (unzoomForDrag)
- scenario: Zoom a draggable window in an 800×600 desktop, then shrink the desktop to 600×400 and set lock.resize. The zoomed window displays at 600×400. Drag its title band with movement allowed. This branch returns no patch, so the caller changes x/y but retains the original 800×600 placement size. The new coordinates invalidate zoomOf, and the window jumps back to 800×600 during a move that should preserve its displayed size.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: rendered zoom size differs from stored size after viewport resize
- confidence: sure

## Controls cover a north resize handle despite clear space below it
- where: src/layout/desktop-controls.ts:244 (controlAffordances)
- scenario: Use an ordinary 100×80 desktop window with controls: ['close'], drag: false, resizable: ['n'], edgeSize: 10 and handleSize: 10. The north handle covers the full 100×10 title band. The fallback places Close over the last 10 pixels of that handle because it counts 90 pixels of remaining grip. The next fallback could place Close just below the handle and keep both affordances clear.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlapping fallback runs before the clear body fallback
- confidence: sure

## A malformed track list hides the grid conflict that will throw at runtime
- where: src/layout/config-check.ts:238 (hasValidValue)
- scenario: A host supplies grid config { tracks: { cols: '100, 100' }, maxCols: 4, maxItems: 6 }, for example by copying a comma-separated setting from a form. The untyped config bag accepts it. The checker treats the string as an active tracks.cols option, says maxCols is ignored and suppresses the maxCols/maxItems conflict. Grid's listedColumns requires a nonempty array, so maxCols remains active and readDims throws. The diagnostic should retain the conflict when the track list is unusable.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: function
- cause: opaque nested option presence substitutes for runtime shape validation
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 6 -->
