## Flowed pages strand photos that fit together
- where: src/layout/page.ts:268 (paginate)
- scenario: Use pageStrategy(justifiedStrategy) with default inner options, mode flowed, a 300×100 body, and three square photos. One photo needs 200 px of height and two need at least 150 px, but three fit in one 100 px row. Pagination stops each search at the singleton failure, assigns three pages, and renders no photo on any page. A failed prefix is conclusive only for a strategy whose capacity cannot improve when another item is added.
- evidence: read
- severity: medium
- size: design
- cause: nonmonotonic capacity treated as monotonic
- confidence: sure

## Assigned pages can reject a reorder that leaves page capacity unchanged
- where: src/layout/page.ts:730 (pageStrategy.canAccept)
- scenario: Put one child on page 0 and a second on page 1 in an assigned pager wrapping a grid with maxItems 1. Let the first page be full and the pager infer its page count from the children. Reorder the only child on page 1. The reorder preserves its page and the preview leaves it there, but canAccept removes it from the inferred page count, clamps the shown page to 0, and tests both children against the single slot there.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: acceptance treats incumbents as arrivals
- confidence: sure

## Wrapping a mixed floating layout in a pager makes tiled children count as floats during drops
- where: src/layout/page.ts:409 (pageFloat)
- scenario: Drag a tiled child from pageStrategy(floatingStrategy(stripStrategy)) into a tear-enabled stack whose childOrder is controlled. The inner float hook classifies the child as tiled, but the pager drops the floats predicate. sourceFloatStrategy then classifies it as floating, and the drag engine rejects the drop as docking into a controlled parent. The same drop from the unwrapped mixed layout takes the ordinary controlled-order path.
- evidence: read
- severity: medium
- size: function
- cause: float predicate omitted by wrapper
- confidence: sure

## Bounded justified layouts choose unnecessarily tiny rows
- where: src/layout/justified.ts:63 (fittingRows)
- scenario: Lay out nine square photos in a 900×700 bin with rowHeight 300, minRowHeight 100, justifyLast true, and overflowMode unplaced. The preferred three 300 px rows need 900 px, so the fallback picks a single 100 px row, the shortest arrangement that places all nine. Rows of three and six would use 450 px, meet the configured band, and have a lower squared deviation from the 300 px target.
- evidence: read
- severity: medium
- size: design
- cause: fallback uses shortest height to rank equally full layouts
- confidence: sure

## Flowed pagination reruns the inner layout for every prefix of a page
- where: src/layout/page.ts:269 (paginate)
- scenario: A 1000×1000 icon board with 32×32 fixed cells can show 900 icons on one page. Its pager runs the full grid layout on 1, then 2, through all 900 icons before drawing the page, processing at least 405,450 item visits per update. A drop preview repeats the prefix scans, even when every child still fits. The calls compute full layouts when pagination only needs the page break.
- evidence: read
- severity: medium
- size: design
- cause: linear scan of full-layout prefixes
- confidence: sure

## Assigned pagers expose unplaced children to focus selection
- where: src/layout/page.ts:668 (pageStrategy.shownChildren)
- scenario: Mount an assigned pager wrapping columnStrategy with inner overflowMode unplaced. On the shown page, put a focusable 400 px wide card in a 300 px body with rotation off. Column reports it unplaced and supplies no shownChildren hook. The pager returns the IDs of all children assigned to the page anyway, so the focus visibility query accepts the card and skips the viewport layout that would have excluded it.
- evidence: read
- severity: medium
- size: function
- cause: page membership used as fallback for layout visibility
- confidence: sure

## Nested config can report conflicts between options that only the outer wrapper reads
- where: src/layout/inner-config.ts:98 (compositeSpec)
- scenario: Wrap a custom icon strategy in desktopStrategy. The custom strategy supports resize and drag as mutually exclusive modes. Set resize and drag on the desktop and supply an explicit inner bag selecting drag alone for the icon strategy. Both switches are valid on the desktop, and the icon strategy sees only the nested switch, but validation reports the flat pair as mutually exclusive because the inner strategy's flat conflict is active even with a nested bag.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: flat conflicts lack a scope condition for shared fields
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
<!-- done: 7 findings, files read: 11 -->
