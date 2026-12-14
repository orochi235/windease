## Nested configuration still triggers conflicts between ignored flat options
- where: src/layout/inner-config.ts:63 (compositeSpec)
- scenario: A desktop using column layout has legacy flat cols and columnWidth values and supplies inner: { cols: 2 }. Layout uses the nested bag exclusively, but the validator still reports the two ignored flat keys as mutually exclusive, even though neither participates in layout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flat conflicts are evaluated unconditionally
- confidence: sure

## An incoming child's old page can change the page shown during preview
- where: src/layout/page.ts:204 (paginate)
- scenario: The target has only pages 0 and 1 and retains state.page = 4 after higher pages disappear. It displays page 1. Drag a child from another assigned desktop where its placement.page is 4. The insert preview counts that old assignment, switches to page 4 and hides the target's page 1 children. Landing excludes the arrival from the page count, writes page 1 and shows it there instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview derives page count from the incoming assignment before relocating the ghost
- confidence: sure

## A capped weighted row can leave room unused while an uncapped pane can grow
- where: src/layout/resize.ts:229 (shareLeftover)
- scenario: A 60px strip has two shared panes. A has share 0.61 and min 40px, B has share 0.39 and max 15px. Once B caps, A should get 45px. The solver chooses the bend 40 / 0.61, then multiplying that bend by 0.61 gives 39.99999999999999. A is treated as below its floor and removed from the slope, leaving sizes 40px and 15px.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: recomputing bend membership in size units changes which bounds compare equal
- confidence: sure

## A later sorted item can force earlier items onto separate pages even when they fit together
- where: src/layout/page.ts:171 (paginate)
- scenario: A flowed shelf page is 100×100 and sorts by height. Its children in order are 50×60, 40×60, and 100×100. The wrapper lays out the entire suffix, letting the last child pack first and take the whole page. It takes the first rejected child as proof that only a singleton page is possible, then does the same to the second child. It produces three pages where the first two tiles fit side by side on page 0 and the last tile fits on page 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first rejection in a reordered suffix is mistaken for prefix capacity
- confidence: sure

## Cell drops can land beneath the page switcher instead of in the page body
- where: src/layout/page.ts:530 (cellAt)
- scenario: A 100px-high assigned page has a 20px bottom bar, cell drops enabled, and an inner grid with cols: 1, maxRows: 2, fill: false, and cell: { h: 50 }. Only the first row is occupied. A pointer at y=90 is over the switcher, but the wrapper passes it to the grid, whose second track extends to y=100. An arriving card can be assigned that cell under the switcher.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cell hit testing offsets the point without checking the page body bounds
- confidence: sure

## A top page bar leaves a wrapped stack's tab geometry at its old origin
- where: src/layout/page.ts:429 (compose)
- scenario: Wrap a stack in a page with a 20px top bar and use its bandY or tabY channels to draw tabs as documented. A top stack band that starts at inner y=0 is displayed starting at outer y=20, but the channel still gives y=0, drawing the tabs over the switcher and leaving their reserved band empty.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts, src/layout-types.ts
- size: design
- cause: placement offsets are applied without translating position-valued channels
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

<!-- done: 6 findings, files read: 10 -->
