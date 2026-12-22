## Flowed pagination skips a fitting three-item prefix
- where: src/layout/page.ts:230 (flowedPageLength)
- scenario: Wrap justified in a flowed pager with a 600×100 body, four square photos, rowHeight 200 and gap 200. One and two photos cannot fit vertically. Three fit in a single row about 67px tall. Four cannot fit because their gaps alone use the width and any split includes a row that exceeds the height. The pager probes 1, 2 and 4, then gives the first photo a singleton page where it remains unplaced. The first three photos could appear together on the first page.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: exponential probes skip a nonmonotonic fit interval
- confidence: sure

## One oversized item per page makes flowed pagination quadratic
- where: src/layout/page.ts:230 (flowedPageLength)
- scenario: Open a flowed shelf gallery with hundreds of 180px-wide cards, then narrow the body to 160px. Each prefix is rejected because its first card exceeds the width. For each singleton page the search lays out increasingly large prefixes all the way through the remaining items, so even the final probe alone visits N + (N − 1) + … + 1 cards across all pages. This repeats when a page consumer requests layout or visibility. The shelf's size rejection cannot be reversed by appending another card.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: design
- cause: exhaustive prefix growth on each rejected singleton
- confidence: sure

## A page wrapper drops the incoming window size needed to invert a warped drop
- where: src/layout/page.ts:420 (pageFloat)
- scenario: Use pageStrategy(warp(desktopStrategy(), tilt())) and call floatNode on a window from another parent that already has a preferred size, omitting the optional size override. floatNode supplies the incoming LayoutItem to the page hook. The hook drops it, so Warp inverts the cursor point without the window dimensions even though it uses those dimensions when projecting the placed window. The resulting drawn top-left can miss the requested drop point.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: line
- cause: incoming LayoutItem omitted from the forwarded float arguments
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

<!-- done: 3 findings, files read: 11 -->
