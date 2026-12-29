## Wide desktop windows put title controls over the north resize edge
- where: src/layout/desktop-controls.ts:270 (controlAffordances)
- scenario: Lay out a 200×80 desktop window with drag disabled, one close control, resizable: ['n'], edgeSize: 10 and handleSize: 10. The north edge fills the 10px band and the first search finds no room. The fallback places the close box at y=0 over that edge because enough horizontal grip remains. There are 70px of clear body space below the edge, where the next fallback could have placed the button without overlap.
- evidence: read
- severity: medium
- fix: src/layout/desktop-controls.ts
- size: line
- cause: the overlapping fallback runs before the clear-body fallback
- confidence: sure

## Auto column widths break flowed pagination's prefix search
- where: src/layout/column.ts:105 (columnStrategy.layout)
- scenario: Use pageStrategy(columnStrategy) in flowed mode with a 200×100 viewport, no gap and inner.overflowMode: 'unplaced'. Given panes in order at 60×60, 130×60 and 10×40, the one-pane prefix fits. The two-pane prefix uses three 60px columns, so the 130px pane needs all three and is refused at y=60. The three-pane prefix instead uses twenty 10px columns and all three fit side by side. The pager stops after probing two and puts the latter panes on a second page even though the same strategy fits them all on the first.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts, src/layout/pack.ts
- size: design
- cause: a later small pane changes the column lattice after an earlier refusal
- confidence: sure

## Grid diagnostics say a string cell width overrides a working orientation
- where: src/layout/config-check.ts:247 (hasValidValue)
- scenario: Supply grid config { cell: { w: '56' }, orientation: 'tall' }, for example with a width copied from a form input. The config bag accepts the string and the conflict checker emits that orientation is ignored when cell.w is set. Grid's fixedCell rejects the string, leaves the width automatic and still uses the tall orientation. The diagnostic should flag the invalid width and leave orientation active.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: line
- cause: the cell spec leaves width untyped, so the conflict checker treats presence as validity
- confidence: sure

## Files read

src/layout/capacity.ts
src/layout/cell-packer.ts
src/layout/channel-rects.ts
src/layout/column.ts
src/layout/config-check.ts
src/layout/desktop-controls.ts

<!-- done: 3 findings, files read: 6 -->
