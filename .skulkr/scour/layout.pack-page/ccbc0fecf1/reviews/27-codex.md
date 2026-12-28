## Flowed pagination cuts a masonry page before trying a longer prefix that fits
- where: src/layout/page/paginate.ts:175 (flowedPageLength)
- scenario: Wrap default columnStrategy in a flowed pager sized 100×70 and give it 60×60, 40×60 and 20×10 cards in that order. Two cards use 40px columns, so the first reserves both columns and the second is refused. Three cards use 20px columns, so the first two fit side by side and the third fits below. The pager settles on one card after the two-card probe and never tries the three-card layout, even though this documented built-in combination can fit all three.
- evidence: read
- severity: medium
- fix: src/layout/column.ts
- size: design
- cause: prefix search assumes column geometry is independent of prefix length
- confidence: sure

## A flowed pager misses a custom strategy's only fitting prefix
- where: src/layout/page/paginate.ts:195 (flowedPageLength)
- scenario: A custom justified-style strategy for a single row accepts exactly three children at the measured size and reports the rest of the prefix lengths unplaced. Give the pager four children. It tries lengths 1, 2 and 4, gives the first child a singleton page on which it cannot render, and only then finds the row of three. The strategy satisfies the documented flowed rule because every length after the three-child fit is refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exponential probes skip lengths before the first fit
- confidence: sure

## Page switchers paint below overlapping inner controls with an explicit paint depth
- where: src/layout/page/state.ts:67 (switchers)
- scenario: Wrap a strategy with a bottom-edge click control whose rect overlaps the pager's bottom bar, whose rect.z is 0, and whose paintDepth is 5. The page switcher gets z=1, so the inner control wins pointer input in that area. The switcher computes a depth above overlapping controls but uses their rect.z instead of their effective depth.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ignores affordance paintDepth
- confidence: sure

## An off-page desktop window is measured using its icon packer's size rule
- where: src/layout/page/strategy.ts:266 (compose)
- scenario: Use an assigned pager around desktopStrategy(shelfStrategy), with a regular window on page 1 that has an 80px placement width, a 120px preferred width, and content-sized height. While page 0 is shown, the pager gives the window a 120px measurement width because the desktop's icon strategy is a packer. When page 1 shows, desktop uses the window's 80px placement width. The hidden content is measured at the wrong wrapping width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the innermost packer's sizing rule is applied to children handled by its wrapper
- confidence: sure

## Bounded justified rows can fit a longer prefix after they refuse a shorter one
- where: src/layout/justified.ts:283 (layout)
- scenario: Give a flowed justified pager six square photos in a 600×350 body with rowHeight 200 and gap 200. Three photos fit in a row of height 66⅔. Four or five require a second row of height at least 200 or cannot make a valid break, so they do not fit. Six fit in two three-photo rows with total height 333⅓. The pager stops after the four-photo probe and shows three photos, even though its documented inner strategy can fit all six.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: design
- cause: fitting a dense new row can reduce the height of a longer prefix
- confidence: sure

## A child-derived cap can reduce a container below its own minimum
- where: src/layout/limits.ts:50 (withDerivedLimits)
- scenario: Put an auto-sized nested strip with minSize.w=150 in a horizontal strip. Give the nested strip one child with maxSize.w=100 and no minimum. The nested strip derives max.w=100 with no min.w, and the merge leaves the crossed bounds at min.w=150 and max.w=100. The parent's sizing code resolves these to 100, although the documented merge resolves crossed bounds to the floor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the cap is raised only on axes with a derived minimum
- confidence: sure

## An incoming direct preview can create a phantom page
- where: src/layout/page/strategy.ts:197 (compose)
- scenario: Preview an arrival via insertItem, omit the optional reorder flag, and give the incoming item placement.page=4 from its old parent. The destination's current page is 0 and it otherwise has one page. The preview splices the child into the destination without marking it as an arrival, so assignedPages creates five pages before the child is moved into page 0. A committed arrival would be assigned to page 0 and leave only one page.
- evidence: read
- severity: low
- fix:
- size: line
- cause: a synthesized arrival retains an unspecified reorder flag
- confidence: sure

## Rejecting an incoming preview leaves reveal handles at shifted slots
- where: src/layout/page/strategy.ts:243 (compose)
- scenario: In an assigned pager around a two-item strip with neighbor resize and overshoot set to hide, show pinned panes A and B with hidden pane H between them. Directly preview an unpinned arrival at index 0 using insertItem and reorder:false. The splice moves H's before index from 1 to 2. The strip refuses the arrival because both slots are pinned, and the fallback removes the arrival while keeping the shifted index. H's reveal affordance moves from the seam near B to the trailing edge even though the preview was rejected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rejected preview restores visible items without restoring hidden slot indices
- confidence: sure

## A flowed justified gallery probes the whole remainder for each unsized photo
- where: src/layout/page/paginate.ts:152 (lengthAfterRefusal)
- scenario: Mount a flowed justified gallery with hundreds of content-measured photos that have neither an aspect hint nor their first natural measurement yet. The justified packing rule returns 0 as soon as it sees the first unsized item. The pager turns that answer into a probe of length 2 and then retries progressively larger prefixes up to the whole remainder. It repeats on every singleton page, performing quadratic item work while every trial is known to fail because it contains its unsized first item.
- evidence: read
- severity: medium
- fix: src/layout/justified.ts
- size: function
- cause: the pager treats a definitive refusal as the absence of a useful packing rule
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

<!-- done: 9 findings, files read: 17 -->
