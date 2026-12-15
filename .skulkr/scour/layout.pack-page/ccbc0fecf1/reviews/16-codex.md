## Flowed pages split a row that fits when its items are laid out together
- where: src/layout/page.ts:217 (paginate)
- scenario: Wrap justified in a flowed pager with a 200×100 body and rowHeight 200, and give it two square photos. A singleton needs a 200px-high row and is unplaced. Both photos together fit side by side in a 100px-high row. Pagination stops at each failed singleton and creates two pages with no visible photo instead of one page containing both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prefix fitting assumed monotone
- confidence: sure

## A desktop wrapper rejects a valid flat packing overflow option in its config diagnostics
- where: src/layout/inner-config.ts:85 (compositeSpec)
- scenario: Configure desktopStrategy(shelfStrategy) with the legacy flat config { overflowMode: 'unplaced' }. The shelf receives the flat bag and honors the bound, but config checking reports that the value must be 'clip' or 'scroll'. The advertised flat configuration should validate the value the wrapped strategy accepts.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: colliding flat key loses the inner value spec
- confidence: sure

## Bounded justified galleries abandon the target height even when a closer fit exists
- where: src/layout/justified.ts:64 (fittingRows)
- scenario: Lay out eight square photos in a 300×170 bin with rowHeight 100, minRowHeight 0, and overflowMode 'unplaced'. The preferred three-row layout is too tall. Two rows of four at 75px fit and stay much closer to the target, but the fallback picks a single 37.5px row because it minimizes the bottom edge among layouts that place the same number of photos.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounded fallback optimizes height instead of row-break cost
- confidence: sure

## Flowed page focus visibility drops children sized by live measurement
- where: src/layout/page.ts:602 (shownChildren)
- scenario: Use pageStrategy(shelfStrategy) in flowed mode with content-sized cards and no preferredSize. The host layout passes the cards' natural measurements, so cards render on the shown page. Focus visibility rebuilds LayoutItems without those measurements in strategy-visibility.ts. The pager reruns packing with the rebuilt items and filters the result down to no placements, so focus successor and announcements disagree with the rendered page.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/container-host/wire.ts
- size: design
- cause: focus repaginates without host measurements
- confidence: sure

## An intervening wrapper lets an inner assigned pager overwrite an arrival's outer page
- where: src/layout/page.ts:79 (nestedPageOptions)
- scenario: Put floatingStrategy(pageStrategy(gridStrategy)) inside an assigned pager with a ContainerHost, switch the outer pager to page 1, and use store.moveNode to move a tiled card into it. The outer land hook assigns page 1, then the forwarded land hook reaches the inner pager, whose independent page state is 0. It rewrites placement.page to 0, so the card belongs to outer page 0 instead of the page shown.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout/forward.ts
- size: design
- cause: page ownership only follows directly nested pagers
- confidence: sure

## Cell targeting after a page switch writes coordinates into the old page
- where: src/layout/page.ts:690 (cellAt)
- scenario: Start dragging a child on assigned page 0, switch to page 1 with the page command, and hover a cell that is empty on page 1 but occupied on page 0. The pager offers the cell using page 1's grid. The same-parent cell commit only patches placement.cell, so it writes that cell to the child still on page 0. Back on page 0 the dropped child can be unplaced due to the collision. The pager should refuse a cell target on a page the child will never enter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cell hit-test scopes the grid without checking the incumbent's page
- confidence: sure

## The paged grid loses the container's cell drop options
- where: src/layout/page.ts:692 (cellAt)
- scenario: Configure an assigned grid pager with outer drop: { cell: 'displace' } and inner compact: 'up'. The host enables cell hit-testing, but page passes only the inner bag to grid.cellAt, so the grid rejects an occupied cell instead of offering the displacement. Supplying the same drop bag under inner makes the hit-test work but produces an unknown-key diagnostic for that nested bag.
- evidence: read
- severity: medium
- fix: src/layout/config-check.ts
- size: function
- cause: container drop policy stripped at the page boundary
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/placement-of.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts

<!-- done: 7 findings, files read: 10 -->
