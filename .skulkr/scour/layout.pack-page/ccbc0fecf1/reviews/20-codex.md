## Flowed pagination overrides a wrapped desktop's overflow policy
- where: src/layout/page.ts:76 (boundedOptions)
- scenario: Wrap desktopStrategy(shelfStrategy) in a flowed pager. Use inner.overflowMode: 'clip' for the desktop and inner.inner for the shelf options. A desktop window that extends beyond the page body should be clipped while the shelf is bounded for pagination. The recursive override changes both options bags to 'unplaced'. Desktop recognizes 'clip' and 'scroll', so it takes its overflow-reporting path and can make the supposedly clipped window scrollable.
- evidence: read
- severity: medium
- size: function
- cause: applies a packer-specific overflow mode to every wrapper
- confidence: sure

## Assigned pagers mark withheld children as visible to focus navigation
- where: src/layout/page.ts:672 (shownChildren)
- scenario: Use an assigned pager over justifiedStrategy with two focusable children on page 0. Give one an aspect hint and leave the other without an aspect or size. The inner layout reports the second child unplaced. The pager's visibility hook falls back to all assigned IDs because justified has no shownChildren hook, so focus successor selection can treat the withheld child as visible even with a measured viewport.
- evidence: read
- severity: medium
- size: function
- cause: assigned visibility falls back to page membership instead of placements
- confidence: sure

## Page wrappers erase the distinction between tiled and floating children
- where: src/layout/page.ts:409 (pageFloat)
- scenario: Drag a tiled child with placement.page from pageStrategy(floatingStrategy(stripStrategy)) into a stack with tear: 'float'. The source lookup treats every child as floating because the page wrapper omits float.floats. The drop runs dock cleanup and deletes placement.page. An ordinary move of the same tiled child preserves its placement bag.
- evidence: read
- severity: medium
- size: line
- cause: float layer predicate omitted during hook forwarding
- confidence: sure

## Composite config checks can reject compatible wrapper options
- where: src/layout/inner-config.ts:100 (compositeSpec)
- scenario: Wrap a custom layout that declares inset and handleSize mutually exclusive in floatingStrategy. Configure floating's own inset and handleSize together and put the custom layout's config in inner, with only one of those options there. Both outer values go exclusively to floating, yet the forwarded flat conflict reports them as mutually exclusive even though the custom layout receives only the valid nested bag.
- evidence: read
- severity: low
- size: function
- cause: flat inner conflicts remain active for wrapper-owned keys in nested mode
- confidence: sure

## Capacity checks on the last assigned page count children from another page
- where: src/layout/page.ts:222 (shownWithSource)
- scenario: Wrap a capped grid with maxItems: 1 in an assigned pager. Put one child on page 0 and one on page 1, then show page 1 and attempt a same-parent insert of its only child with drop checks enabled. canAccept drops the source's page when calculating the page count, clamps the shown page back to 0, and sends both children to the grid. The grid rejects the drop as over capacity even though the reorder stays on page 1 and leaves its count unchanged.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/layout-types.ts
- size: design
- cause: treats an incumbent source as a cross-parent arrival
- confidence: sure

## Justified pocket config silently ignores misspelled dimensions
- where: src/layout/justified.ts:119 (justifiedStrategy)
- scenario: Configure a gallery with pocket: { w: 40, height: 40 }. The config checker accepts the object and the pack pass silently disables the pocket because h is absent. columnStrategy declares the same option's w and h fields and reports the same typo, as the config diagnostics promise.
- evidence: read
- severity: low
- size: line
- cause: pocket schema validates only the outer object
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
