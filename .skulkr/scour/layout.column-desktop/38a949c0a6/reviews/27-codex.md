## A literal dotted key can hide a conflict in a wrapped strategy
- where: src/layout/config-check.ts:201 (hasValidValue)
- scenario: Wrap a custom strategy with `desktopStrategy`. Give the inner strategy numeric keys `cols`, `columnWidth` and the literal key `inner.cols`, and declare `cols` and `columnWidth` exclusive. The wrapper exposes the literal key `inner.cols` for flat legacy options and also forwards the nested conflict as `inner.cols` versus `inner.columnWidth`. Config `{ inner: { cols: 3, columnWidth: 100 } }` sets both nested values, but conflict lookup checks for an absent literal top-level key and misses the exclusive warning.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts
- size: design
- cause: flattened conflict paths share the namespace of literal keys
- confidence: sure

## Zoom and iconify can move a move-locked sibling out of its cascade slot
- where: src/layout/desktop-controls.ts:243 (dispatchControl), src/layout/desktop-controls.ts:290 (dispatchControl)
- scenario: On a desktop with the default 24 px cascade, show unpositioned windows A and B and set `lock.move` on B. B starts at (24, 24). Zooming A sets its explicit coordinates, so it no longer takes a cascade slot. Iconifying A with an icon layer that places it removes it from the cascade as well. Both control paths propose only A's patch and B jumps to (0, 0). Title drags and edge resizes that remove A from the cascade already preserve B's shown position.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: control proposals skip the cascade hold used by other desktop gestures
- confidence: sure

## A north resize edge can remove every requested title control
- where: src/layout/desktop-controls.ts:179 (controlAffordances)
- scenario: Set `handleSize: 12`, `edgeSize: 12`, `resizable: ['n']` and `controls: ['close', 'minimize']` on a 200 × 100 window. The north edge consumes the entire title band, all candidates have zero height, and neither requested control is available by pointer or keyboard. Each option is independently accepted and the controls disappear silently when combined.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts, src/layout/desktop/resize.ts
- size: design
- cause: controls and resize edge compete for the entire title band
- confidence: sure

## A desktop wrapping another desktop reports its minimizable conflict twice
- where: src/layout/desktop-controls.ts:73 (withControlConflicts)
- scenario: Check `{ controls: ['zoom'], minimizable: true }` against `desktopStrategy(desktopStrategy())`. The composite inherits the inner desktop's flat minimizable conflict and this helper appends the same conflict again, so the checker emits the same ignored-option diagnostic twice.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: wrapper appends a conflict already inherited from its child
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

The frozen commit has no `src/layout/desktop.ts`. I read the split desktop implementation under `src/layout/desktop/` as needed to trace calls into the listed files.

<!-- done: 4 findings, files read: 5 -->
