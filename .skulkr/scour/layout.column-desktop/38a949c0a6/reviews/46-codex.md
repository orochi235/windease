## Grid config diagnostics treat an unusable cell width as a fixed width
- where: src/layout/config-check.ts:251 (hasValidValue)
- scenario: A host forwards a cell-width form field as `{ cell: { w: '120' }, orientation: 'tall' }` in the container's untyped config bag. The checker accepts `cell` as an opaque object and uses the string as an active `cell.w` blocker, so it says `orientation` is ignored and never identifies the mistyped width. The grid's `fixedCell` rejects the string and still uses `'tall'`, choosing two columns for five unit items where `'wide'` would choose three.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: function
- cause: opaque object paths count presence as validity
- confidence: sure

## Automatic column width can split a flowed page that fits in one page
- where: src/layout/column.ts:104 (columnStrategy.layout)
- scenario: Use `pageStrategy(columnStrategy)` in flowed mode with inner `overflowMode: 'unplaced'`, a 300×50 body, and items 150×50, 120×50, and 30×50 in that order. The first item fits. The two-item probe uses 120px columns, so the first item reserves both and the second is refused. The pager closes the page at one item and never tries three. All three fit in a single row when tried together because the 30px item changes the grid to ten columns and the three spans are 5, 4, and 1. The built-in column strategy breaks the flowed pager's documented prefix contract.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: design
- cause: column geometry changes with the probed prefix
- confidence: sure

## Dragging out of zoom uses the zoomed content height for the restored grip
- where: src/layout/desktop-controls.ts:404 (unzoomForDrag)
- scenario: Give a desktop window a fixed 150px width, content-sized height, and a 32px handle. Its text wraps to 48px at 150px but measures 16px after zooming to 400px. Grab the middle of the zoomed band and drag to restore. `itemSize(restored)` sees the old 16px measurement from the zoomed width and puts the top 8px above the pointer. When the React measurement box reports 48px at the restored width, the band is 32px high and the pointer remains 8px from the top, a quarter of the band instead of the documented halfway grip.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: reused width-dependent measurement after restoring width
- confidence: likely

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 6 -->

