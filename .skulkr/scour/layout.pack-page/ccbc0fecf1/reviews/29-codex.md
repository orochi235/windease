## Flowed paging can skip the only fitting prefix
- where: src/layout/page/paginate.ts:195 (flowedPageLength)
- scenario: Wrap justifiedStrategy with a logging layout function and pass that strategy to a flowed pager with four square photos, width 600, height 100, rowHeight 200 and gap 200. Prefixes of one and two require 200px, three fit at about 67px, and four cannot fit. The logging wrapper has no registered packing rule, so the pager tests 1, 2 and 4, gives the first photo a refused singleton page and leaves the first page blank.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Exponential probing before the first known fit
- confidence: sure

## An overlapping inner affordance can cover the page switcher
- where: src/layout/page/state.ts:67 (switchers)
- scenario: An inner strategy returns a click affordance that extends into the bottom bar, with rect.z 1 and paintDepth 10. The pager gives the overlapping switcher depth 2. The renderer uses paintDepth 10 for the inner affordance, so it takes clicks meant for the page switcher.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Paint-depth override ignored
- confidence: sure

## A derived maximum can shrink a container below its declared minimum
- where: src/layout/limits.ts:49 (withDerivedLimits)
- scenario: In a horizontal strip, give a nested strip a minSize.w of 300 and one open child with maxSize.w of 200 and no minimum. The nested strip derives max.w of 200 and leaves min.w absent. The merger retains the declared minimum of 300 but keeps the cap at 200. The outer strip's automatic sizing resolves the conflict at 200 even with ample room. The derived-limits contract resolves crossing limits at the floor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The floor only wins on axes with a derived minimum
- confidence: sure

## Off-page desktop windows can be measured at the icon packer's width
- where: src/layout/page/strategy.ts:266 (compose)
- scenario: In pageStrategy(desktopStrategy(shelfStrategy)), put a sized window on page 1 with placement.size.w of 150, preferredSize.w of 250 and sizing.h set to content. While page 0 shows, the pager finds shelfStrategy's own-size rule and tells React to wrap the window at 250px. On page 1 desktop draws the window at the explicit 150px width. Its off-page height measurement describes a different wrap width, even if the pane already rendered at 150px on an earlier visit.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: function
- cause: The deepest packer's sizing rule is applied to items its wrapper places itself
- confidence: sure

## A refused external preview moves hidden slots in the fallback layout
- where: src/layout/page/strategy.ts:243 (compose)
- scenario: On an assigned page, supply a hidden slot before visible child B at index 1 and an external insertItem preview at index 0. An inner strategy that renders reveal handles from hidden and refuses the preview returns isPreview false. The pager removes the ghost and lays out the existing children again, but forwards the hidden slot at index 2, the index adjusted for the ghost. The reveal moves past B during a drop that the strategy refused.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Hidden indexes remain shifted after the preview item is removed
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

<!-- done: 5 findings, files read: 17 -->

