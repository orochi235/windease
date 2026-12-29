## Title controls can move into the window body when a resize strip fills the title band
- where: src/layout/desktop-controls.ts:276 (controlAffordances)
- scenario: Give a 100×100 window `handleSize: 22`, `edgeSize: 22`, `resizable: ['n']`, and all four controls, with title dragging off. The north edge takes the whole 22px title band. The first overlap attempt picks four 22px controls and rejects the remaining 12px grip. The next fallback draws the controls at y=22 relative to the window, below the chrome glyphs, despite room for four 20px controls and a 20px grip in the band. The intended partial overlap is available here, but the body fallback takes precedence over the narrower in-band layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: body fallback precedes grip-reserving title layout
- confidence: sure

## Auto-width masonry can end a flowed page before a longer prefix that fits
- where: src/layout/column.ts:104 (columnStrategy.layout)
- scenario: Wrap `columnStrategy` in `pageStrategy` with `mode: 'flowed'`, no gap or bar, and a 300×100 viewport. In order, give the items sizes 150×60, 130×60 and 75×20. One item fits. The two-item prefix uses 130px columns, so the first item spans both columns and the second cannot fit at y=60. The full prefix instead uses four 75px columns: the first two items fit side by side and the third fits at y=60. The pager stops at the failed two-item prefix and splits a group that fits on one page. Auto-width column breaks the documented prefix contract the flowed pager relies on.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: design
- cause: page probes infer different column widths from different prefixes
- confidence: sure

## The config checker says grid orientation is ignored when the fixed width is zero
- where: src/layout/config-check.ts:251 (hasValidValue)
- scenario: A grid using `orientation: 'tall'` supplies `cell: { w: measuredWidth }` while its measured width is still 0 on mount. The checker says `orientation` is ignored because `cell.w` is set. Grid's `fixedCell` only activates a positive finite width, so at 0 it still uses the requested orientation. The diagnostic should follow the same activation rule as layout.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: line
- cause: opaque object presence stands in for the fixed-width predicate
- confidence: sure

## A pinned desktop window offers a Depth button it cannot use
- where: src/layout/desktop-controls.ts:101 (windowControls)
- scenario: Enable pinning on a desktop with controls set to ['depth'] and two overlapping windows in the same layer. Pin one window with setPinned. Its layout still returns an enabled, focusable “toggle depth” click affordance, but dispatchDesktop always declines the click while getPinnedIndex returns a slot. The pin should still protect the window's rank, and the offered control should reflect that the operation is unavailable.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: the control list omits the dispatch pin check
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 4 findings, files read: 6 -->
