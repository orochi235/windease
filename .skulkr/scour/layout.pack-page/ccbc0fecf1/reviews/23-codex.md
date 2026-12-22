## Flowed pagination skips a fitting prefix between failed probes
- where: src/layout/page.ts:230 (flowedPageLength)
- scenario: Wrap justifiedStrategy in a flowed pager with a 300×80 body, gap 100, and four square items. Prefixes of one and two require rows 200 and 100 pixels high respectively. Three fit together at about 33 pixels high, while four require a second row and cannot fit. Pagination probes only 1, 2 and 4, then gives the first item a singleton page on which it cannot render. The first page should display three items.
- evidence: read
- severity: medium
- size: function
- cause: exponential probes skip nonmonotone fits
- confidence: sure

## A paged desktop loses the arriving child's float placement context
- where: src/layout/page.ts:421 (pageFloat)
- scenario: Call floatNode to bring a child carrying placement.icon: true into pageStrategy(desktopStrategy(shelfStrategy)). The tear helper supplies the child as incoming, but pageFloat omits it when it calls desktop's float hook. Desktop therefore writes x/y without clearing icon, and the child goes into the icon layout instead of becoming a floating window at the requested point. The same omission prevents the desktop hook from clearing an incoming child's minimized flag.
- evidence: read
- severity: medium
- size: line
- cause: incoming omitted from float forwarding
- confidence: sure

## Direct page layout previews omit incoming children
- where: src/layout/page.ts:251 (paginate)
- scenario: Call pageStrategy(gridStrategy).layout with an empty items array and an incoming preview carrying insertId, insertItem, cursor and reorder: false, as allowed by the layout preview contract. In assigned mode the pager looks for the ghost only among existing items, passes no preview to grid and rejects the arrival. In flowed mode it returns isPreview: true with no ghost placement or page channel. The preview should insert and lay out the supplied child on page zero.
- evidence: read
- severity: low
- size: function
- cause: preview assumes the host already spliced arrivals
- confidence: sure

## Flowed pagination lays out quadratic numbers of items when sizes are missing
- where: src/layout/page.ts:230 (flowedPageLength)
- scenario: Mount a flowed shelf for a large gallery of content-sized children before their first measurements arrive, with no preferred sizes. Every prefix fails because the leading child is unsized. For every singleton page the probes still test all the way through the remaining list. At 1,000 children even the final probe per page alone sends 500,500 item entries through shelf layout before measurement can settle. A leading item that the shelf cannot place at any prefix length needs only a singleton decision.
- evidence: read
- severity: medium
- size: design
- cause: full suffix probing for permanently rejected leading items
- confidence: sure

## Off-page cards lose their packing width during initial measurement
- where: src/layout/page.ts:610 (compose)
- scenario: Mount a flowed shelf with a 300×100 body and three 140×100 preferred-size cards with sizing.h set to content. Two cards fit on the first page and the third starts off-page. The pager returns only the shown page's measurement hints and marks the third card unplaced, so React measures that card at the 300px viewport width when it has no last placed width. The shelf then uses the measured 300px width in preference to 140px, and the card appears full-width when its page is first selected. The off-page measurement should use the width at which the card was packed.
- evidence: read
- severity: medium
- size: function
- cause: off-page measurement widths discarded
- confidence: likely

## Assigned pages hit-test displacement drops but lay out without displacement
- where: src/layout/page.ts:262 (paginate)
- scenario: Wrap grid in an assigned pager with top-level drop: { cell: 'displace' } and inner: { cols: 1, compact: 'up' }. Drop B on A's explicit cell at row zero. The pager's cellAt forwards drop, so grid returns a cell with priority that puts B ahead of A in the trial. The pager's layout passes only inner to grid, so grid ignores that priority and orders the two by child order. With A before B, A stays above B after the drop instead of yielding its row.
- evidence: read
- severity: medium
- size: function
- cause: drop config forwarded only to cell hit-testing
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/placement-of.ts
src/layout/placement-proposal.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts

<!-- done: 6 findings, files read: 11 -->
