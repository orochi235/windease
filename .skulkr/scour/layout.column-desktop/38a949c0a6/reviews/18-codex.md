## Title controls cover side resize handles when top corners are disabled
- where: src/layout/desktop-controls.ts:184 (controlAffordances)
- scenario: A 200 × 100 window with `resizable: ['e']` and `controls: ['close']` uses the default end alignment. Both placement candidates offer a 22px control, so `between` wins with zero end inset. The close box covers the top 22px of the east resize handle's hit area. The side handle should stay clear when its top corner is disabled.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: corner width substitutes for the side inset even when the corner is absent
- confidence: sure

## An ignored option can trigger a mutual-exclusion warning against an active option
- where: src/layout/config-check.ts:340 (checkKeys)
- scenario: A custom strategy declares `width` and `count` exclusive and declares `width` ignored when `responsive` is set. With `{ width: 100, count: 3, responsive: true }`, the checker resolves `width` as ignored but still emits an exclusive-key warning naming `width` and `count`. The ignored-key diagnostic already explains the configuration and `count` has no active competitor.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: exclusivity counts valid keys and requires only one active key
- confidence: sure

## A single distant cell allocates a mask for every intervening grid row and column
- where: src/layout/cell-packer.ts:63 (CellMask.write)
- scenario: A spreadsheet annotation view uses the documented `placement.cell` API to retain source coordinates and shows one annotation in the last row and column of a 16,384-column, 1,048,576-row sheet. Reserving that one cell allocates a 2 GiB mask even though the grid contains a single child. This can exhaust browser memory or throw during layout. Mask storage should grow with the occupied cells or rows for such a sparse grid.
- evidence: read
- severity: low
- fix: none
- size: design
- cause: dense mask allocation through the furthest occupied row at full grid width
- confidence: sure

## Dragging a shaded zoomed window can leave the pointer below its title band
- where: src/layout/desktop-controls.ts:325 (unzoomForDrag)
- scenario: With `drag: true`, `shadeHeight: 12`, and the default 22px handle, zoom a window whose original height is 80px, then minimize it to a shade. Grab the shade 9px from its top and drag vertically. Unzooming preserves `minimized`, so the displayed band is still 12px high, but the grab offset becomes 16.5px because the calculation uses the restored full window height. The window jumps up and the pointer falls outside the title band instead of staying at the same relative position.
- evidence: read
- severity: medium
- fix: src/layout/desktop/dispatch.ts
- size: function
- cause: restored grip offset uses unshaded size for a window that remains shaded
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

`src/layout/desktop.ts` is absent from the working tree and from frozen commit `0f39d57bdb5c4ad8bc98a87fef0a7a713084d76c`.

<!-- done: 4 findings, files read: 5 -->
