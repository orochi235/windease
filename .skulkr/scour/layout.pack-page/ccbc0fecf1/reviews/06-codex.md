## A capped sibling can leave almost all available space unused in a weighted strip
- where: src/layout/resize.ts:231 (shareLeftover)
- scenario: Lay out a 100px strip with shares 0.09 and 0.91, a 1px minimum on the first pane, and an 8px maximum on the second. The second caps at 8px and the first gets 1px, leaving 91px unused. The first pane should get the remaining 92px.
- evidence: read
- severity: medium
- size: line
- cause: Multiplying the lower breakpoint by its weight rounds just below the floor and excludes the pane from the segment's slope.
- confidence: sure

## An incoming child's old page can move the preview to a desktop the drop will never use
- where: src/layout/page.ts:204 (paginate)
- scenario: Select desktop 3 in an assigned page container, then remove its last child and the last child on desktop 2 so the stored page remains 2 while rendering clamps to 0. Drag in a child carrying page 2 from another container. Acceptance, cell targeting, and landing use page 0. The preview counts the ghost's old page and jumps to page 2 instead, hiding the page the pointer was over.
- evidence: read
- severity: medium
- size: function
- cause: The preview counts the incoming item's carried page before clamping the shown page.
- confidence: sure

## Sorting the whole remaining queue can split items that fit together on a flowed page
- where: src/layout/page.ts:164 (paginate)
- scenario: Use flowed pages with a bounded 100×100 shelf, height sorting, and children ordered 50×50, 50×50, 100×100. The shelf tries the large item first and leaves both small items unplaced, so pagination gives the first small item a page of its own. The second pass does the same to the second small item. The first two items fit side by side on one page and the large item fits on the next.
- evidence: read
- severity: medium
- size: design
- cause: The first spill from the entire suffix is treated as the capacity of the prefix, even when later children displaced earlier ones.
- confidence: sure

## A flowed grid resizes against different cell widths than it draws
- where: src/layout/page.ts:367 (pageStrategy)
- scenario: Wrap a resizable three-column grid in flowed pages. In a 150px-wide body put one child with a 75px minimum width in the first column. Flowed layout uses 75px cells and draws its seam at x=75. Moving the seam to x=80 is interpreted against 50px cells by dispatch, so the child jumps to two columns and 150px wide. At x=80 the pointer is still in the first span's rounding range for the displayed grid.
- evidence: read
- severity: medium
- size: function
- cause: Layout forces overflowMode to unplaced while forwarded dispatch receives the raw inner options and defaults to squeeze.
- confidence: sure

## A top page switcher overlays the stack tabs reported by the layout
- where: src/layout/page.ts:429 (compose)
- scenario: Wrap a stack in assigned pages and reserve a 30px top switcher. The stack's body is shifted down and its tab band starts at y=30 in the outer container. An overlay drawing the tabs from the documented bandY or tabY channel draws them at y=0 in the switcher instead.
- evidence: read
- severity: medium
- size: function
- cause: Rects and sticky insets are translated to the wrapper's coordinates while absolute channel positions stay local.
- confidence: sure

## A second config write from an inner affordance undoes the first
- where: src/layout/inner-config.ts:37 (innerConfigPatch)
- scenario: Wrap a custom strategy in pageStrategy with nested config. Its reset affordance calls updateContainerConfig twice for the same parent, first to reset gap and then to reset padding. Each update would merge in a standalone container. The second forwarded write replaces the entire inner bag using the pre-dispatch gap, silently undoing the first reset.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: function
- cause: Nested patch reconstruction uses the same captured config for every update in the dispatch.
- confidence: sure

## Desktop config validation rejects the packer's working legacy overflow mode
- where: src/layout/inner-config.ts:60 (compositeSpec)
- scenario: In desktopStrategy(shelfStrategy), set the documented legacy flat overflowMode to 'unplaced' for the icons. The inner shelf reads it and bins overflowing icons. The config checker reports it as an invalid value because it sees only the desktop's 'clip' and 'scroll' choices.
- evidence: read
- severity: low
- size: design
- cause: The outer spec replaces a shared flat key's inner validation rule even when the same value is still read by the inner layout.
- confidence: sure

## A small drift limit leaves repulsion searching the entire unrestricted candidate grid
- where: src/layout/repel.ts:98 (layout)
- scenario: An annotation board uses drift: 0 to let overlapping labels stay at the same anchor. With 1,000 content-measured labels of distinct widths and heights at that anchor, later labels still enumerate both axes' candidate coordinates from every preceding label. Even though no movement is allowed, layout computes hundreds of millions of distances before returning unchanged positions.
- evidence: read
- severity: low
- size: function
- cause: The distance cap is checked after the search, and impossible candidate rows and columns are still enumerated.
- confidence: sure

## Flowed grid previews draw live resize handles on displaced panes
- where: src/layout/page.ts:190 (paginate)
- scenario: Enable grid resizing inside a flowed page and drag a card to an earlier slot. With the ghost inserted, the wrapped grid draws normal resize seams at the displaced positions even though the page marks the result as a preview. The same grid's preview path suppresses those affordances until the drop settles.
- evidence: read
- severity: low
- size: function
- cause: The flowed branch calls the normal inner layout without preview context and marks it as a preview afterward.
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

<!-- done: 9 findings, files read: 10 -->
