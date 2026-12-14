## Repel ignores sizes in the supported legacy placement bag
- where: src/layout/item-place.ts:8 (itemSize)
- scenario: A caller supplies a hand-built item with `meta: {x: 10, y: 10, size: {w: 60, h: 40}}` and no `placement`, measurement or preferred size. Repel reads the position from the legacy placement bag but withholds the item for missing size. The same placement compatibility rule should resolve both fields.
- evidence: read
- severity: low
- size: line
- cause: size lookup bypasses placementOf
- confidence: sure

## A prototype property used as a sort name can throw during packing
- where: src/layout/pack.ts:57 (sortKeys)
- scenario: A shelf layout receives two sized items and `sort: '__proto__'` in its config record. The unknown order should preserve input order, but the inherited object is put into the comparator list and called as a function. With `sort: 'constructor'`, the inherited function also prevents subsequent valid sort keys from breaking ties correctly.
- evidence: read
- severity: low
- size: line
- cause: inherited properties accepted as sort key functions
- confidence: sure

## Pocketing can add a rotation channel to justified layouts
- where: src/layout/pack.ts:294 (packPocketPass)
- scenario: Configure justified rows with a valid pocket and `rotate: true` in the options record. A justified layout without the pocket has no rotation channel. With the pocket, even when no items qualify, all placed items acquire rotation 0, although neither justified pass supports rotation.
- evidence: read
- severity: low
- size: line
- cause: pocket result infers rotation support from raw config
- confidence: sure

## Shared pane caps are settled before sibling floors change the available space
- where: src/layout/resize.ts:100 (clampExplicitSizes)
- scenario: A 100px strip has three equal-share panes, one capped at 20px, one with a 60px floor and one unrestricted. The cap pass requests 20/40/40, then raises the middle request to 60 and proportionally shrinks the other two to about 13.33/26.67. With the 60px floor reserved, the other equal shares should each get 20px.
- evidence: read
- severity: medium
- size: function
- cause: sequential cap redistribution and floor scaling use different proportional bases
- confidence: sure

## Assigned-page hover allocates a bucket for every empty page
- where: src/layout/page.ts:116 (shownWithSource)
- scenario: Drag into an assigned page/grid configured with 1,000 pages and only a few children, or with one child filed on page 999. Each pointermove's capacity check allocates 1,000 arrays before considering the handful of items. Acceptance must stay O(items) regardless of the page count or highest assigned page.
- evidence: read
- severity: medium
- size: function
- cause: dense page construction on the acceptance path
- confidence: sure

## A batch arrival can keep an empty desktop selected using page numbers from the source
- where: src/layout/page.ts:293 (landOnShownPage)
- scenario: With no configured minimum above one, show page 3, then remove its last child so layout displays page 0 while state still says 3. Move two visible nodes together from another container with old page numbers 3 and 4. Store.moveNodes adopts both before emitting their individual settle events. While handling the first, the second's carried page keeps page 3 available. The first is filed there and then keeps it available for the second. Both should land on page 0, the desktop shown before arrival.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/store.ts
- size: design
- cause: per-child arrival processing includes siblings from the same move
- confidence: sure

## The inner arrival hook gets a page projection made before the arrival was reassigned
- where: src/layout/page.ts:421 (land)
- scenario: Move a child carrying page 0 into an assigned container showing page 1 whose inner strategy initializes arriving children from `ctx.items`. Page patches the store to page 1, then forwards the original item snapshots. The inner hook gets the arriving ID but cannot find that item in its page.
- evidence: read
- severity: medium
- size: function
- cause: forwarded arrival context retains stale placement snapshots
- confidence: sure

## Flowed grid previews retain cells that the committed reorder clears
- where: src/layout/page.ts:139 (paginate)
- scenario: In a flowed grid, drag the second of two children, explicitly assigned to column 1, ahead of the first in a two-column page. Pagination uses the old cell reservation during the preview, leaving the source on the right. A committed reorder releases the cell, so the source flows into column 0.
- evidence: read
- severity: medium
- size: function
- cause: flowed pagination discards the insert preview including its cell-release semantics
- confidence: sure

## Flowed page results discard the preview acceptance flag
- where: src/layout/page.ts:368 (compose)
- scenario: Preview a reordered child in a flowed page wrapping a grid. The fast preview returns the spliced layout but reports `accepted: false` because compose deletes the preview flag. Page's drag acceptance allows the reorder, and the React host needs the preview flag to mark that layout as a preview and suppress the source's real chrome.
- evidence: read
- severity: medium
- size: function
- cause: flowed wrapper erases the preview flag after applying the insert
- confidence: sure

## Page wrappers drop the pointer before running the inner layout
- where: src/layout/page.ts:335 (compose)
- scenario: Wrap a grid with a pointer-driven swell warp, then use that strategy inside a page. Moving the pointer over the page never produces the inner swell. The page accepts a layout input with a pointer but passes neither it nor the pointer translated into the content area to the inner strategy.
- evidence: read
- severity: medium
- size: function
- cause: transient pointer omitted from forwarded layout inputs
- confidence: sure

## A top page bar leaves forwarded drop preview coordinates in the wrong frame
- where: src/layout/page.ts:193 (paginate)
- scenario: Wrap an inner strategy whose drop preview chooses a row using the cursor and configure a 30px top bar. A cursor at outer y=40 should reach the inner strategy at y=10, but it receives y=40. The page already subtracts the same offset for cell hit tests and affordance events.
- evidence: read
- severity: medium
- size: line
- cause: preview cursor bypasses the page origin translation
- confidence: sure

## Sticky rows and their seams can scroll into the reserved top page bar
- where: src/layout/page.ts:345 (compose)
- scenario: Use a paged scrolling grid with a 30px top bar and a sticky heading at inner y=0. The heading starts at y=30, but with 50px of scrolling its viewport y becomes max(30, 50 + 0) - 50 = 0. A sticky row seam has the same problem. Both should stick below the reserved bar at viewport y=30.
- evidence: read
- severity: medium
- size: function
- cause: placements and affordance rectangles shift but their sticky insets do not
- confidence: sure

## Nested page switchers dispatch to the outer page
- where: src/layout/page.ts:392 (reduce)
- scenario: Wrap a flowed page inside an assigned page and enable both bars. The inner and outer switches emit the same IDs such as `page:1`. Clicking the inner switch reaches the outer reducer's prefix test and changes the outer page while the inner selection stays put.
- evidence: read
- severity: medium
- size: design
- cause: switcher IDs share an unscoped namespace
- confidence: sure

## Floating under a top bar can use a larger offset than layout
- where: src/layout/page.ts:229 (pageFloat)
- scenario: Use a paged desktop with clamp disabled, a 40px top bar, and a viewport temporarily shrunk to 30px. Floating at y=20 stores inner y=-20 and layout adds back only 30, displaying outer y=10. Both paths should use the same bar offset to preserve the requested point.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/tear.ts, src/dnd/DragEngine.ts
- size: design
- cause: float hook has no viewport for the bar clamp
- confidence: sure

## Preview insertion disagrees with store insertion for clamped or omitted indices
- where: src/layout/preview-items.ts:19 (withPreviewItem)
- scenario: A headless host previews an external child at index -1 before issuing the same move. The preview appends while the store clamps the index to 0. With an omitted index on a same-parent move, the preview leaves the item in its current position while the store appends it.
- evidence: read
- severity: low
- size: function
- cause: preview uses different insertion defaults and bounds from moveNode
- confidence: sure

## Wrapper config checks can report an active flat option as ignored
- where: src/layout/inner-config.ts:33 (compositeSpec)
- scenario: Desktop wraps a shelf with flat `gap: 8` and `inner: null`. Config diagnostics report that the flat gap is ignored because inner is set. Layout rejects the null inner bag, uses the flat fallback, and applies the 8px gap.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: ignored diagnostic checks presence while layout checks object shape
- confidence: sure

## Wrapping a strategy suppresses its config conflict diagnostics
- where: src/layout/inner-config.ts:31 (compositeSpec)
- scenario: A column packer reports that `cols` and `columnWidth` conflict. Use that same config in the icon layer of desktop, either flat or nested under `inner`, and the wrapper accepts both keys without that diagnostic even though the column packer still chooses one.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts, src/layout/desktop.ts, src/layout/floating.ts, src/layout/page.ts
- size: design
- cause: composition forwards field specs without strategy conflict rules
- confidence: sure

## Repel searches every edge pair even when the requested position is already clear
- where: src/layout/repel.ts:92 (layout)
- scenario: Lay out 1,000 nonoverlapping cards with distinct x and y coordinates, as on a large canvas. Each card accepts its requested position on the very first trial with distance zero, yet still computes the distance to every combination of previous cards' x and y edges. This adds cubic work to an already-clear board and can stall interactive relayout.
- evidence: read
- severity: medium
- size: function
- cause: nearest-position search continues after finding a zero-distance solution
- confidence: sure

## Flowed pagination retains every earlier page's full spill list
- where: src/layout/page.ts:159 (paginate)
- scenario: Paginate a catalog of 10,000 items through a grid that fits one item per page. Each inner result includes every remaining child in `unplaced`, and pagination retains all those results until it selects the shown page. About 50 million IDs are held at once even though only one page's result is returned.
- evidence: read
- severity: medium
- size: function
- cause: full inner results are retained for every page
- confidence: sure

## A justified pocket can spill outside a bin configured to withhold leftovers
- where: src/layout/pack.ts:291 (packPocketPass)
- scenario: In a 100×100 justified layout with `rowHeight: 100`, put one aspect-1 flow item beside one 10×10 preferred-size item diverted by `pocket: {w: 20, h: 20}` and set `overflowMode: 'unplaced'`. The flow item fills the box, the pocket has no room, and the spill is laid out at y=100 anyway. The documented pocket contract says the spill should be withheld in this mode.
- evidence: read
- severity: low
- fix: src/layout/justified.ts, README.md
- size: function
- cause: spill pass relies on the inner strategy honoring overflowMode
- confidence: sure

## Dragging the only child on the last assigned page changes the page used to judge the drop
- where: src/layout/page.ts:116 (shownWithSource)
- scenario: A paged grid has a full page 0 and one child on page 1, with no configured minimum page count. While viewing page 1, drag that child within the grid. The wrapper removes it before counting pages, clamps the selection to page 0, and counts it as one more child on the full page. It rejects a drop on page 1 even though that page has room. The assigned preview uses the same removal-before-clamp rule, so it can also show page 0 during the drag.
- evidence: read
- severity: medium
- size: design
- cause: page selection cannot distinguish a resident drag source from an external insertion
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

<!-- done: 21 findings, files read: 10 -->
