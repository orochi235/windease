## Bounded justified rows can stretch the last visible row despite justifyLast being off
- where: src/layout/justified.ts:205 (justifiedStrategy.layout)
- scenario: Lay out three square items in a 100×30 bin with rowHeight 20, gap 50, overflowMode 'unplaced', and the default justifyLast. The preferred breaks put two items in a 25px justified row and the third below it. The bin holds only the first row. The fitting pass finds the same two-item prefix at the correct ragged height of 20px, but the layout discards it because it places the same count. The visible row stretches to 25px even though both items fit at the target height.
- evidence: read
- severity: low
- size: function
- cause: last row tracked by the full sequence instead of the displayed prefix
- confidence: sure

## Flowed previews disagree about accepting the same drop depending on the page shown
- where: src/layout/page.ts:466 (compose)
- scenario: In a 100×100 flowed shelf containing two 80×80 items on separate pages, preview inserting a 120×60 item between them. On page 0 the preview reports success because the oversized item gets a singleton page offscreen. On page 1 the same insertion is marked rejected because the shelf reports the oversized item unplaced on that page. The flowed drop policy accepts the insertion from either page, so its preview should give the same answer and show the page count the commit will produce.
- evidence: read
- severity: medium
- size: function
- cause: assigned-page rejection logic also applies to flowed previews
- confidence: sure

## Flowed pagination strands justified items that fit together
- where: src/layout/page.ts:185 (paginate)
- scenario: Wrap justifiedStrategy in flowed mode and lay out two square thumbnails in a 100×60 body with rowHeight 100. A singleton is 100px tall and unplaced, so paginate gives each thumbnail its own page and both pages render empty. When tested together the thumbnails form a 50px-high row that fits. A failed singleton cannot establish that the next prefix will fail.
- evidence: read
- severity: medium
- size: function
- cause: assumes a failed prefix cannot become fitting when extended
- confidence: sure

## Moving the sole tile on the last assigned page checks capacity on a different page
- where: src/layout/page.ts:614 (canAccept)
- scenario: Use an assigned two-column grid with maxItems 2 and cell drops enabled. Fill page 0 with two tiles and put a single tile in column 0 on page 1. Show page 1 and drag its tile into the free column 1. cellAt sees page 1 and finds the free cell, but canAccept excludes the source from the page count, clamps the shown page to 0, and tests the incoming cell against the two tiles there. The same-parent cell move is rejected despite fitting on page 1.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: acceptance context cannot distinguish an incumbent from an arrival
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

<!-- done: 4 findings, files read: 10 -->

