## Flowed pagination skips fitting prefixes between rejected probes
- where: src/layout/page.ts:230 (flowedPageLength)
- scenario: Wrap justifiedStrategy in a flowed pager with a 600×80 body, gap 200, justifyLast true, and four square items. The one- and two-item prefixes need heights of 600 and 200. Three items fit in one row about 67 pixels high, but four cannot share a row because their gaps alone consume the width. The pager probes 1, 2, and 4, rejects each, and opens with an unplaced singleton instead of the three items that fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exponential probing skips intermediate prefixes before the first success
- confidence: sure

## Flowed pagination can cross the first full-page boundary
- where: src/layout/page.ts:230 (flowedPageLength)
- scenario: Use the custom strategy from the first-rejected-prefix test in src/layout/page.test.ts, but with four children and rejection only at three children. A two-child prefix fits and a three-child prefix withholds a child, so the first page should end at two as specified by the test's rule. The pager tries 1, 2, and 4, sees all three probes succeed, and puts all four children on the first page.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exponential search assumes a later fit cannot follow a rejected prefix
- confidence: sure

## Flowed pagination repeatedly lays out later children behind an oversized item
- where: src/layout/page.ts:285 (paginate)
- scenario: Reduce the viewport of a flowed shelf pager below the width or height of its fixed-size cards, such as a photo collection in a narrow split pane. No prefix fits, but the pager tests exponentially growing slices all the way to the end before assigning the first card a singleton page. It then repeats this for each remaining card. The full-suffix probes alone visit a quadratic number of cards on each layout, even though each card is placed on a page by itself.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no early rejection for an intrinsically unplaceable leading item
- confidence: sure

## A pager discards measurement widths for cards it withholds on other pages
- where: src/layout/page.ts:604 (compose)
- scenario: Put height-to-content cards with preferred widths of 180 px on page 1 of an assigned shelf pager with a 600 px viewport, and open page 0. The pager marks the cards unplaced, but keeps measurement widths only from the inner result for page 0. React falls back to the viewport width for cards never placed, so wrapped text is measured at 600 px while page 1 is hidden. On switching to page 1, the shelf takes that natural width and height ahead of the preferred size, changing how the cards pack.
- evidence: read
- severity: medium
- fix: src/layout/pack.ts
- size: function
- cause: only the shown page contributes offscreen measurement metadata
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
