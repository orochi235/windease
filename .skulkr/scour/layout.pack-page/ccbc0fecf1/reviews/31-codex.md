## Flowed pagination skips valid prefixes after a singleton refusal
- where: src/layout/page/paginate.ts:167 (flowedPageLength)
- scenario: Wrap a custom photo layout that delegates to justified layout through its own layout function. Use four square photos, a 600×100 body, gap 205 and justifyLast true. One and two photos are too tall, three fit at about 63px, and four cannot fit because their gaps alone exceed the width and no shorter row fits beside another. The pager probes 1, 2 and 4, misses 3, and gives the first photo a singleton page where it is unplaced.
- evidence: read
- severity: medium
- size: function
- cause: exponential probing before the first known fit
- confidence: sure

## Page switchers can sit below inner controls that overlap the bar
- where: src/layout/page/state.ts:67 (switchers)
- scenario: An inner drag or click affordance extends into the bottom page bar with rect.z 0 and paintDepth 10. The pager puts its switchers at depth 2 or lower, so the inner affordance draws and receives hits over the page button. The switcher should use the effective paint depth when deciding how high to draw.
- evidence: read
- severity: medium
- size: line
- cause: ignored affordance paintDepth
- confidence: sure

## A child-derived cap can reduce a nested pane below its own minimum
- where: src/layout/limits.ts:48 (withDerivedLimits)
- scenario: A nested horizontal strip has its own minSize.w of 200 and one child with maxSize.w of 100 and no minimum. The derived limits contain only max.w of 100. The merge leaves the nested strip with a minimum of 200 and a maximum of 100. An enclosing horizontal strip's automatic sizing uses 100 as the effective floor and cap, so the pane stays at 100 even with ample room. The merged cap should rise to the 200px floor.
- evidence: read
- severity: medium
- size: line
- cause: own floor applied only when a derived floor exists
- confidence: sure

## A narrow flowed viewport copies a quadratic number of items
- where: src/layout/page/paginate.ts:240 (paginate)
- scenario: A shelf pager lays out a long card gallery after its viewport narrows below the cards' width. Each singleton refusal immediately ends the page, yet the refusal callback first copies every item still waiting. With 10,000 ordinary cards, it copies roughly 50 million references per layout even though the own-size rule returns zero without reading the suffix.
- evidence: read
- severity: medium
- size: function
- cause: eager suffix copies before own-size refusal
- confidence: sure

## Assigned grid pages measure off-page cards at the viewport width
- where: src/layout/page/strategy.ts:266 (compose)
- scenario: A 300px-wide assigned pager wraps a grid with 120px cells. A text card on page 1 starts off-page and requests content height. The pager has neither a pack size nor a trial width for the card, so React measures it at 300px until its page opens, even though its text wraps at 120px. The same grid in flowed mode supplies the 120px wrapping width from its trial.
- evidence: read
- severity: low
- fix: src/layout/page/paginate.ts
- size: function
- cause: no off-page width projection for assigned grids
- confidence: sure

## A packer inside a wrapper supplies off-page widths for children it never packs
- where: src/layout/page/strategy.ts:257 (compose)
- scenario: An assigned pager wraps desktopStrategy(shelfStrategy). A window off-page requests content height, has preferred width 200, and has placement.size.w set to 120. The desktop gives the window width 120 when shown, but the pager finds the shelf's own-size rule and supplies 200 as the window's off-page wrapping width. This overrides even a previously measured width of 120 when the user switches away.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: function
- cause: innermost packing rule applied to wrapper-owned items
- confidence: sure

## Removing a rejected preview leaves hidden slots indexed against the ghost
- where: src/layout/page/strategy.ts:243 (compose)
- scenario: An assigned pager wraps an inner layout that shows reveal affordances by hidden slot and refuses an incoming preview. The prospective row is [A, ghost, B] with a hidden child before B, so its before index is 2. Rejection redraws [A, B] with before still 2, moving the hidden child's reveal slot after B. The fallback should restore the base row's hidden indexes as well as its visible items.
- evidence: read
- severity: low
- size: function
- cause: stale hidden indexes after ghost removal
- confidence: sure

## A flowed grid rejects every drag when the container requests strict cell drops
- where: src/layout/page/strategy.ts:409 (cellAt)
- scenario: Take the PagedGrid story's drop config, { cell: true, fit: 'refuse' }, and switch the pager to mode 'flowed'. The pager returns undefined from cellAt for every point. The React drop target treats that as an invalid required cell and rejects every drag, even onto an empty page, while the pager's canAccept returns true. Returning the ordinary insertion signal, null, would let flowed drops use child order as documented.
- evidence: read
- severity: medium
- fix: src/layout/page.test.ts
- size: line
- cause: invalid-cell sentinel used for ordinary insertion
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
