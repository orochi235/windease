## Bounded justified rows discard their height preferences when they need new breaks
- where: src/layout/justified.ts:57 (fittingRows)
- scenario: Lay out 20 square photos in a 1000×300 bin with gap 10, target height 200, the default 100-pixel floor and overflowMode 'unplaced'. The preferred layout runs out of vertical room and the fallback fits all 20 in one 40.5-pixel row. Two rows of ten fit at 91 pixels each and incur far less deviation below the floor and target. The full prefix fits either way, so the documented height preferences should favor the latter.
- evidence: read
- severity: medium
- fix: src/layout/justified.ts
- size: function
- cause: fallback minimizes total height instead of ranking feasible breaks by row-height cost
- confidence: sure

## A pocket drops the rotation channel when the bin is empty
- where: src/layout/pack.ts:259 (packPocketPass)
- scenario: Run shelf with rotate true and an empty item list, or in bounded mode with only an oversized item that cannot fit in either orientation. The normal pass reports an empty rotation channel map. Add a valid pocket threshold and the result has no channels map even though the packer still supports rotation, since capability is inferred from an existing placement.
- evidence: read
- severity: low
- fix: src/layout/pack.ts
- size: function
- cause: rotation capability inferred from channel entries
- confidence: sure

## An assigned grid can refuse a cell move on its last page using another page's capacity
- where: src/layout/page.ts:139 (shownWithSource)
- scenario: Use an assigned page grid with two columns, maxItems 2 and no explicit page count. Fill both cells in the first row on page 0, put one card on page 1, show page 1 and drag its card to the empty second cell. Cell hit-testing uses page 1 with the card counted for page existence. Acceptance removes its page from the page count, clamps the shown page to 0 and asks the grid to fit three cards there. The same-parent cell move should be evaluated on page 1.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: filtering the source out of page existence even for a same-parent cell move
- confidence: sure

## Flowed previews accept an incoming tile that cannot fit on any page
- where: src/layout/page.ts:225 (paginate)
- scenario: Show page 0 of a flowed shelf in a 300×300 viewport with one 200×200 tile, then hover an incoming 400×100 tile at the end. Pagination gives it an unrenderable page of its own, but the shown page's inner result has neither its placement nor its unplaced ID. The wrapper marks the preview accepted and leaves an extra page and channel entry. The same arrival previewed at the beginning is withheld because its unplaced ID is then in the shown page's result.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: preview acceptance uses only the displayed page's result and assumes off-page candidates fit
- confidence: sure

## Assigned previews move an incumbent to the shown page while reordering leaves it on its own page
- where: src/layout/page.ts:231 (paginate)
- scenario: In a two-page assigned desktop or grid, start dragging a card on page 0 and use the documented host page command to show page 1 during the drag. A same-parent order preview on page 1 removes the card from page 0 and shows it on page 1. The reorder emits node.reordered and keeps placement.page at 0, so the card disappears from page 1 on release. An incumbent order preview should agree with the page membership the reorder preserves.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: arrival page projection also applied to same-parent reorder
- confidence: sure

## Flowed pagination loses its bin constraint through explicitly nested wrapper config
- where: src/layout/page.ts:66 (innerOptions)
- scenario: Wrap floatingStrategy(shelfStrategy) in a flowed page and configure the shelf under the floating layer's documented inner key, for example with gap 8. Two tiled 200×200 cards in a 300×300 body should take two pages. Page adds overflowMode 'unplaced' to the floating config, floating hands the shelf only its nested bag, and the shelf uses scroll mode. The children stay on one overflowing page. Moving gap to the supported flat form changes pagination.
- evidence: read
- severity: medium
- fix: src/layout/page.ts, src/layout/floating.ts
- size: design
- cause: a required layout constraint is injected into one config bag and discarded at the next wrapper
- confidence: sure

## A top page bar adds its full height to a vertical grid resize
- where: src/layout/page.ts:423 (pageStrategy)
- scenario: Wrap a resizable grid with two 80-pixel rows in a page with a 40-pixel top bar and a 300-pixel viewport. Drag the first row seam down 1 pixel from its visible y of 120. The grid receives the pointer at 121 but computes against its local seam at 80, so it writes 121 pixels instead of 81. The wrapper shifts the affordance and cell hit-test point but forwards drag-event points in the outer coordinate system.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: inner affordance events are missing the page-body coordinate transform
- confidence: sure

## A desktop's config spec rejects a legacy flat option its packer honors
- where: src/layout/inner-config.ts:81 (compositeSpec)
- scenario: Configure desktopStrategy(shelfStrategy) with flat overflowMode 'unplaced' for the icon shelf. The documented flat fallback hands the value to the shelf, which uses it to keep overflowing icons unplaced. ContainerHost's config check reports the operative value as invalid because the desktop's 'clip'/'scroll' field overwrites the shelf's 'scroll'/'unplaced' field in the composed spec.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts, src/layout/config-check.ts
- size: design
- cause: overlapping config keys are validated against only the outer strategy's spec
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
