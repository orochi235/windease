## Moving the only child to a different cell on its assigned page can be refused as a drop onto a full page
- where: src/layout/page.ts:134 (shownWithSource)
- scenario: Use page(grid) with a full page 0 and a single grid item assigned to page 1, with no explicit page count. Drag that item within page 1 to a free cell. cellAt uses page 1, but canAccept removes the source from the page count, clamps to page 0, and asks the grid to accept one more child there. The reorder should be evaluated on page 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page counting excludes a local source as if it were an arrival
- confidence: sure

## Sticky content can slide over the page bar or stick too far inside the body
- where: src/layout/page.ts:258 (shiftInset)
- scenario: Wrap a grid with a vertically mirrored desktop icon layer to get bottom-sticky cells and seams, then add a 20px page bar. A bottom bar leaves their bottom inset unchanged, so they stick 20px too low when the trailing constraint engages. A top bar adds 20px to their bottom inset even though the body's bottom edge did not move. Trailing insets should account for the space reserved on the trailing edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: leading-edge translation is applied to both kinds of inset
- confidence: sure

## Flowed pagination reruns layout on nearly every suffix prefix
- where: src/layout/page.ts:179 (paginate)
- scenario: Lay out a 1,000-photo gallery with page(shelf) and five photos per page. Even to show page 0, the wrapper lays out prefixes of length 1,000 through 5, then 995 through 5, and so on. At a capacity of five this is about 100,000 full shelf calls and tens of millions of item visits on the synchronous layout path, repeated when switching pages or resizing. Common bounded packers need a way to determine page boundaries without retrying every oversized prefix.
- evidence: read
- severity: high
- fix: src/layout-types.ts
- size: design
- cause: exhaustive descending prefix search for every page
- confidence: sure

## A top page bar leaves stale leading overflow after moving the desktop content down
- where: src/layout/page.ts:487 (compose)
- scenario: Use page(desktop) with a 20px top bar and an unclamped window at inner y=-10. The returned rect starts at y=10, but the result still reports overflow.top=10 from the inner desktop. A scrolling React host adds a 10px leading margin and scroll origin for content that now lies entirely at or below y=0.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: leading overflow is copied in the inner coordinate system
- confidence: sure

## The same full assigned grid accepts or rejects an incoming preview depending on the layout entry point
- where: src/layout/page.ts:439 (compose)
- scenario: Preview an incoming card on page 0 of page(grid) with inner.maxItems=1 and one incumbent. Append the card. The fast getDropPreview rejects it and returns the incumbent layout. runStrategyForContainer with the same preview passes the inserted draft to page.layout, where grid.layout sets isPreview=true simply because preview was supplied, even though the card is unplaced. The wrapper retains the rejected card's page channel and presents the draft as accepted.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: a preview geometry flag is treated as an acceptance decision
- confidence: sure

## Nested composites report the same configuration conflict twice
- where: src/layout/inner-config.ts:70 (compositeSpec)
- scenario: Configure desktop(floating(column)) with { inner: { cols: 2, columnWidth: 50 } }. The column exclusivity rule lands at inner.cols and inner.columnWidth both through floating's existing nested rule and through desktop prefixing floating's flat rule. checkStrategyConfig emits two identical diagnostics for the one conflict.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited nested rules overlap with newly prefixed flat rules
- confidence: sure

## Repel can leave windows overlapping at the exact drift limit
- where: src/layout/repel.ts:95 (repelStrategy.layout)
- scenario: With gap=0 and drift=0.3, a 10.4px-wide window starts at x=0 and a 10px-wide window starts at x=10.1 on the same row. Both are 10px tall. Moving the latter to x=10.4 clears the overlap at the configured limit, but the computed difference is 0.3000000000000007 and gets discarded before collision testing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drift checks have no subpixel tolerance
- confidence: sure

## A desktop window can cover the page-switch buttons
- where: src/layout/page.ts:271 (switchers)
- scenario: Use the documented page(desktop) setup with two pages and a 28px bottom bar. Place the top-ranked window low enough that its bottom crosses into the bar, which is possible with the default desktop settings. A window at z=2 covers any switch button it overlaps because the switch buttons render at z=0. Clicking in that part of the bar hits the window instead of changing pages.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page controls sit below overlapping inner placements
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

<!-- done: 8 findings, files read: 10 -->
