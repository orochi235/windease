## Config validation says an active grid row cap is ignored
- where: src/layout/config-check.ts:307 (checkKeys)
- scenario: Check grid options `{ cols: 3, rows: 2, maxRows: 4 }`. The checker correctly reports that `cols` shadows `rows`, then also reports that `rows` shadows `maxRows`. With `cols` present, grid uses `maxRows: 4` as its live row cap. Removing it based on the diagnostic makes the grid uncapped.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: design
- cause: an ignored key still acts as a blocker for another ignored-key rule
- confidence: sure

## Zoom and restore discard a window's individually stored coordinate
- where: src/layout/desktop-controls.ts:236 (dispatchControl)
- scenario: Give a window a preferred size and placement `{ x: 120 }`, then zoom and restore it before the host patches `{ y: 40 }`. The first layout uses the cascade until both coordinates are available. Zoom treats that cascade as evidence that neither coordinate was stored and restore deletes both. The final patch therefore leaves the window cascading instead of placing it at `(120, 40)`.
- evidence: read
- severity: low
- size: function
- cause: the zoom record conflates cascade geometry with absent stored coordinates
- confidence: sure

## Dragging a zoomed shade can move its title band away from the pointer
- where: src/layout/desktop-controls.ts:285 (unzoomForDrag)
- scenario: Use `drag: true`, `handleSize: 22`, `shadeHeight: 12` and both zoom and minimize controls. Zoom a 150×90 window, minimize it to a shade, then drag from 10px down its band. The drag restores its size and leaves it shaded, but anchors the pointer about 18px down by calculating against the full window's 22px band. The displayed band is still 12px tall, so the pointer slips below it instead of keeping its grip.
- evidence: read
- severity: low
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: restored title-band height ignores the shade
- confidence: sure

## Config validation skips conflicts on a class-backed options bag
- where: src/layout/config-check.ts:156 (hasValidValue)
- scenario: Call the exported checker with column's spec and a class instance with enumerable `cols = 3` and `columnWidth = 100` fields. The checker reads and validates both fields in its main loop, then skips their exclusivity check because the bag has a class prototype. Column reads the same properties when laying out and silently ignores `columnWidth`. The checker should flag the conflict just as it does for the same fields in an object literal.
- evidence: read
- severity: low
- size: function
- cause: top-level field validation and conflict checks use different object predicates
- confidence: sure

<!-- src/layout/desktop.ts is absent from frozen commit 7fb0bc910026f9918845105e086a3c0d5d69a61a. -->

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts
<!-- done: 4 findings, files read: 5 -->
