## Reordering the only child on the last assigned page can be refused by a different page
- where: src/layout/page.ts:218 (shownWithSource)
- scenario: Use an assigned pager with a one-item grid, one child on page 0 and one child on page 1. Show page 1 and reorder its child within the same parent. The drag engine supplies sourceId for the insert acceptance check. The pager excludes that child's page from the page count, clamps to page 0, and asks the grid to accept both children. It should check the one child on page 1, where the reorder leaves it.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/layout-types.ts
- size: design
- cause: acceptance treats incumbents as arrivals
- confidence: sure

## Flowed pagination gives items singleton pages even when an ordered prefix fits
- where: src/layout/page.ts:267 (paginate)
- scenario: Put four square photos in pageStrategy(justifiedStrategy) with its default 200px target and a 600×160px body. A singleton's ragged 200px row cannot fit, so the pager puts the first photo on a page alone and repeats for the rest, leaving four blank pages. The four photos together fit the inner strategy in a 150px row. The pager should find that fitting ordered prefix before declaring the first photo unable to fit.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: assumes adding items cannot make a prefix fit
- confidence: sure

## An assigned pager nested immediately inside a flowed pager can hide every child
- where: src/layout/page.ts:103 (innerOptions)
- scenario: Wrap an assigned pageStrategy(gridStrategy) with a flowed pageStrategy and give its children placement.page = 1. The outer wrapper forces bounded options but leaves the inner pager assigned. The inner pager starts on page 0 and reports every child unplaced, so the outer pager creates singleton pages that each show a blank body. The documented nested-pager behavior is for the inner pager to flow the children.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: bounded options bypass nested pager normalization
- confidence: sure

## The pager classifies tiled children as floating during a drop
- where: src/layout/page.ts:409 (pageFloat)
- scenario: Put a tiled child on assigned page 1 of pageStrategy(floatingStrategy(gridStrategy)) and drop it into a tear-enabled stack. Floating's floats predicate returns false for the tile, but the page wrapper drops the predicate. The drag engine treats the tile as a float and runs dockNode, which clears its page placement and rejects drops through controlled child orders. A tiled child should take the ordinary move path.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: float layer predicate not forwarded
- confidence: sure

## Flat config conflicts can be reported for options read only by the outer wrapper
- where: src/layout/inner-config.ts:98 (compositeSpec)
- scenario: Wrap a custom strategy that declares inset and handleSize mutually exclusive with floatingStrategy. Supply both keys for the floating wrapper and provide inner: {} so the wrapped strategy receives neither. Config checking still warns that the two outer options clash, although the wrapper uses both. The inner conflict should be checked only against the bag forwarded to the inner strategy.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts, src/layout/config-check.ts
- size: design
- cause: inner conflict rules remain active in the outer option scope
- confidence: sure

## Justified silently accepts misspelled pocket dimensions
- where: src/layout/justified.ts:119 (justifiedStrategy)
- scenario: Configure pocket: { w: 40, height: 40 } on a justified photo layout. The config checker accepts the object and the packing pass disables pocketing because h is absent. The same typo is diagnosed by the other pocket packers, whose config schemas check both dimension keys.
- evidence: read
- severity: low
- fix: src/layout/justified.ts
- size: line
- cause: pocket schema does not describe its dimension keys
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
