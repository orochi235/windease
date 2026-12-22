## Flowed pagination can skip the first rejected prefix
- where: src/layout/page.ts:230 (flowedPageLength)
- scenario: Wrap justified with flowed paging, four square items, a 200×200 body, rowHeight 100, and gap 100. One and two items fit, three need at least 250 px, and four fit in two 50 px rows. The pager probes lengths 1, 2, and 4 and returns all four on page 0. The first-rejection behavior exercised by the non-monotone test in page.test.ts requires ending page 0 after item two.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: doubling probes skip rejected intermediate prefixes
- confidence: sure

## Resizing through a flowed pager saves its temporary overflow override
- where: src/layout/page.ts:79 (pageOptions)
- scenario: Use a flowed page wrapping floating(grid), with the grid's resizable tracks and overflowMode: 'scroll' configured under floating's inner bag. Drag a grid track seam. The config-write proxy reads the floating options through pageOptions, which has already replaced the nested grid's mode with 'unplaced'. Floating merges the tracks into that projected bag and writes the whole nested bag. Switching the pager to assigned mode afterward leaves the grid withholding items instead of restoring the configured scrolling.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts, src/layout/inner-config.ts
- size: design
- cause: nested config writes merge against effective layout options
- confidence: sure

## Flowed paging repeatedly lays out overlapping suffixes for unsized children
- where: src/layout/page.ts:230 (flowedPageLength)
- scenario: Open a flowed shelf gallery of content-measured cards before measurements arrive, with no preferred sizes. Shelf withholds every card. For each singleton page the pager tries increasingly large prefixes through the entire remaining suffix before finding that the first card fits nowhere. A 900-card initial layout visits at least 405,450 items in the full-suffix probes alone, plus the shorter probes. The same work can recur while the measurements arrive. For shelf an unsized head cannot become sized by adding later cards, so these probes cannot change the answer.
- evidence: read
- severity: medium
- fix: src/layout/pack.ts, src/layout/shelf.ts, src/layout/skyline.ts, src/layout/column.ts
- size: design
- cause: unbounded first-fit search for items that cannot be placed
- confidence: sure

## Paging loses the wrapping width of content-measured shelf cards

- where: src/layout/page.ts:611 (compose)
- scenario: In a flowed shelf pager, show a height-by-content card packed at 180 px wide, switch to another page, and widen the viewport by 60 px. The pager marks the card unplaced without supplying its shelf measurement width. Container's offscreen measurement fallback grows its last placed width to 240 px. Shelf then reads that as the card's natural width, changing its footprint and potentially which cards fit on a page. A card withheld directly by shelf keeps the width the packer used through packMeasureWidths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer unplaced items omit inner measurement widths
- confidence: likely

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

<!-- done: 4 findings, files read: 11 -->
