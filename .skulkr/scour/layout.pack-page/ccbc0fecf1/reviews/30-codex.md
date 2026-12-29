## Flowed pagination skips the only fitting prefix between two failed probes
- where: src/layout/page/paginate.ts:167 (flowedPageLength)
- scenario: Wrap a custom copy of justifiedStrategy that delegates layout for instrumentation in a flowed pager. Give it four square photos, a 600×100 body and inner gap 200. One and two photos are too tall, three fit in an approximately 67px row, and four cannot share that row because the gaps use all 600px. The pager probes 1, 2 and 4, then gives the first photo a singleton page where it is unplaced. It should show the first three photos together. The same gap in the search occurs with two nested pagers around the original justified strategy because the outer probe cannot see its packing rule.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: function
- cause: doubling before locating any successful prefix
- confidence: sure

## Flowed masonry breaks a page before a narrower card can make the prefix fit
- where: src/layout/page/paginate.ts:177 (flowedPageLength)
- scenario: Use the documented flowed pager with columnStrategy and its default column sizing, a 100×50 body and cards of sizes 45×50, 50×50 and 5×50 in that order. The first two alone produce 45px columns, and the 50px card spans both columns and cannot fit below the first. All three together produce 5px columns and fit across the single row. The pager stops at its failed two-card trial and puts only the first card on page one, even though the full prefix fits. The built-in masonry configuration violates the prefix assumption the pager relies on.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts, src/layout/column.ts
- size: design
- cause: masonry column width depends on the trial prefix
- confidence: sure

## The page bar can sit behind an overlapping inner control
- where: src/layout/page/state.ts:67 (switchers)
- scenario: An inner strategy returns a resize handle that overlaps the bar with rect.z of 1 and paintDepth of 10. The explicit paintDepth is used by the React host for the handle, while the pager gives the switchers depth 2. The handle intercepts clicks over that portion of a page button. The switchers should be above the handle, just as they are above a handle that expresses its depth through rect.z.
- evidence: read
- severity: medium
- fix: src/layout/page/state.ts
- size: line
- cause: switcher layering ignores explicit affordance paint depth
- confidence: sure

## Flowed pages measure floating cards at their tiled width offscreen
- where: src/layout/page/strategy.ts:266 (compose)
- scenario: Use pageStrategy(floatingStrategy(shelfStrategy)) with a flowed pager. Put a tiled card wider than the bin first so the following floating card lands on a later page. Give the floating card height measured from content, a 180px tear size as written by floatNode, and a previous natural measurement at 100px. The successful page trial puts that card in a 180px floating rect because the valid tear record takes precedence. The pager uses packSize for the offscreen width, taking 100px from the natural measurement so the text keeps wrapping at that old width.
- evidence: read
- severity: medium
- fix: src/layout/page/strategy.ts
- size: function
- cause: applies the innermost packer's width rule to items placed by its wrapper
- confidence: sure

## Oversized cards cause quadratic suffix copying in flowed pagination
- where: src/layout/page/paginate.ts:240 (paginate)
- scenario: Open a long flowed shelf gallery in a narrow viewport where every card is wider than the page. The shelf rejects every singleton and its own-size rule needs no more item data, yet each rejection first copies the entire remaining suffix. A 10,000-card list copies roughly 50 million item references during one layout, undermining the single-trial-per-card shortcut.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: function
- cause: eager remaining-items slice before checking the packing rule
- confidence: sure

## A nested container's derived cap can override its own minimum
- where: src/layout/limits.ts:49 (withDerivedLimits)
- scenario: Put a strip group with minSize.w of 200px into an outer horizontal strip. Give its only child maxSize.w of 100px and no minimum. The child strip derives a width cap of 100px with no derived floor. The group keeps its 200px minimum, but the merged cap remains 100px and the outer strip renders it at 100px. The merged limits should resolve the conflict at the 200px floor.
- evidence: read
- severity: medium
- fix: src/layout/limits.ts
- size: line
- cause: floor precedence depends on a derived minimum being present
- confidence: sure

## A justified page can break at the height-cap transition even when a longer prefix fits
- where: src/layout/justified.ts:46 (rowSizing)
- scenario: Put five square photos into a flowed justified page with a 600×120 body and inner options rowHeight 100, maxRowHeight 150 and justifyLast true. A row of one, two or three fits ragged at 100px. Four photos would make a 150px row and cannot fit even if split into shorter rows. All five fit in a 120px row. The pager probes four after two and settles on three, so it splits a set that fits on one page. The cap's ragged fallback makes the built-in strategy violate the pager's prefix requirement.
- evidence: read
- severity: medium
- fix: src/layout/justified.ts, src/layout/page/paginate.ts
- size: design
- cause: a row can grow when its filled height drops into the allowed band
- confidence: sure

## A flowed pager drops its inner strategy's keyboard navigation rule
- where: src/layout/page/strategy.ts:432 (navigate)
- scenario: Wrap a custom grid that returns null for upward navigation from a designated tile in a flowed pager. With both that tile and a tile above it on the same page, pressing Up uses geometric fallback and selects the upper tile. The inner hook's explicit refusal works in the same grid by itself and in assigned mode. It should also apply within a flowed page.
- evidence: read
- severity: medium
- fix: src/layout/page/strategy.ts, src/layout-types.ts, src/focus/resolve.ts
- size: design
- cause: flowed navigation exits before consulting the wrapped hook
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/limits.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/page/config.ts
src/layout/page/paginate.ts
src/layout/page/state.ts
src/layout/page/strategy.ts
src/layout/placement-of.ts
src/layout/placement-proposal.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts
src/layout/same-cell.ts

<!-- done: 8 findings, files read: 17 -->
