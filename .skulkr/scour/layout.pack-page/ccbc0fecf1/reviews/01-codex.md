## Unknown pack sort names can throw during layout
- where: src/layout/pack.ts:57 (sortKeys)
- scenario: Configure a shelf with two sized cards and `sort: 'hasOwnProperty'`. The config is a valid record, and unknown sort names are supposed to preserve input order. The lookup returns an inherited method and sorting calls it without a receiver, throwing instead.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited sort table lookup
- confidence: sure

## Reordering the sole child on the last assigned page targets the previous page
- where: src/layout/page.ts:115 (shownWithSource)
- scenario: Open page 1 of an assigned grid whose page 0 is full and whose only page-1 card is the drag source. With the default page count, removing that card before counting pages makes page 0 the last page. Acceptance rejects the drag against page 0's capacity, and cell targeting also consults page 0. The assigned preview repeats the same counting error and shows the wrong siblings. A same-parent reorder should keep the page-1 card on page 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relocating the source also changes the page used to resolve the drag
- confidence: sure

## Assigned drop acceptance scales with empty page count on every pointermove
- where: src/layout/page.ts:116 (shownWithSource)
- scenario: An assigned desktop with a grid inner, three cards, and one card on page 4999 allocates and fills 5000 page arrays every time canAccept runs. The same work occurs with an explicit pages count. The contract requires O(items), and acceptance needs only the last page index and the items on the shown page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dense page materialization on the acceptance path
- confidence: sure

## Flowed packing can place later cards on earlier pages
- where: src/layout/page.ts:146 (paginate)
- scenario: Wrap shelfStrategy in a flowed page with a 100×100 content area and cards A=60×100, B=60×100, C=40×100 in that order. A fits, B cannot start another row in the bin, and C fits beside A. Page 0 becomes A,C and page 1 becomes B, even though the documented flowed layout fills pages in child order. A reorder may therefore fail to put a card after its predecessor across the page boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selecting any successful placement from the entire remaining suffix
- confidence: sure

## Flowed layout retains every page's copy of the remaining overflow list
- where: src/layout/page.ts:160 (paginate)
- scenario: Show an assigned-order catalog in flowed mode with a capped grid that fits one card on a page. For 5000 cards the retained results hold roughly 12.5 million unplaced ID entries before the wrapper returns a single page. A narrow or short viewport can trigger this with the same catalog that fits many cards per page on a larger screen. Only the shown page's result is needed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retaining complete results for every shrinking suffix
- confidence: sure

## A nested page switcher switches the outer page
- where: src/layout/page.ts:391 (reduce)
- scenario: Wrap a two-page flowed grid with an assigned page strategy and enable both switcher bars. Both bars issue page:0 and page:1 affordance IDs. Clicking the inner Page 2 button is treated as an outer switch, so the inner page cannot be selected from its own bar.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared affordance IDs and prefix-based ownership
- confidence: sure

## Assigned page forwards drop preview points in the wrong coordinate frame
- where: src/layout/page.ts:193 (paginate)
- scenario: Wrap a cursor-positioned strategy with a 30px top page bar. A cursor at y=70 reaches the inner preview as y=70, although that strategy's area starts at y=30 and its cursor should be y=40. When the result is shifted back, a ghost positioned at its supplied cursor appears at y=100. The same wrapper already subtracts the bar for cellAt and affordance events. It also drops the separate pointer input before forwarding the preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forwarding outer preview coordinates and dropping the pointer
- confidence: sure

## The top page bar is omitted from vertical sticky insets
- where: src/layout/page.ts:365 (compose)
- scenario: Place a sticky heading row in a scrolling grid wrapped in a page with a 30px top bar. Its initial rect moves down by 30px, but its inset remains zero. Once scrolled, the host pins the heading against the wrapper's top edge instead of the inner area's leading edge. A sticky row seam carries the same unshifted inset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: translating rectangles without translating sticky metadata
- confidence: sure

## Inner landing hooks receive the page assignments from before the move
- where: src/layout/page.ts:421 (land)
- scenario: Drop a child carrying page 3 from a different parent onto page 0 of a wrapper whose inner land hook initializes arrivals from its items list. The wrapper patches the store to page 0 and then filters the original items, where the child is still on page 3. The inner hook gets the arriving ID without its item and cannot initialize it as it would for a direct drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: forwarding a stale item snapshot after updating placement
- confidence: sure

## Legacy layout items lose their explicit size in repel
- where: src/layout/item-place.ts:7 (itemSize)
- scenario: Pass repel a hand-built LayoutItem with meta containing x, y and size, as allowed by the deprecated alias. itemWant reads the coordinates through placementOf, but itemSize skips meta. The item goes unplaced without any hints, or uses the fallback size if given one.
- evidence: read
- severity: low
- fix:
- size: line
- cause: bypassing the placement compatibility helper
- confidence: sure

## An empty measurement hides cards that have a usable preferred size
- where: src/layout/pack.ts:24 (packSize)
- scenario: A content-sized photo card has a preferred size of 160×90 while its measured content is 160×0 before its image loads. The host's ResizeObserver forwards zero extents. Packing and justified rows discard the card, even though the preferred size gives a usable footprint and aspect. An unplaced child can also lose the measurement element that would have reported the loaded size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: choosing the measurement before checking whether it is usable
- confidence: sure

## Repel searches every candidate even for cards already clear at their requested spots
- where: src/layout/repel.ts:90 (layout)
- scenario: Lay out a canvas of 1000 small, non-overlapping cards with distinct x and y positions. For each card the wanted point is the first candidate and wins with distance zero. The remaining Cartesian product is still scanned, performing on the order of a billion distance calculations across the layout although each card can be returned as soon as its wanted position is found clear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scanning the candidate grid after finding a zero-distance solution
- confidence: sure

## Dragging a tracked grid seam inside a page writes the config at the wrong level
- where: src/layout/page.ts:306 (pageStrategy)
- scenario: Configure pageStrategy(gridStrategy) with resizable pixel tracks under inner and drag a track seam. The forwarded grid handler gets the right nested settings when computing the resize but calls updateContainerConfig on the wrapper's parentId with top-level tracks. Page reads only inner.tracks on the next layout, so the seam does not move and the store acquires an unused tracks key.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts, src/layout/grid.ts
- size: design
- cause: forwarding config reads without scoping writes
- confidence: sure

## Floating into a short page subtracts more than the actual bar height
- where: src/layout/page.ts:229 (pageFloat)
- scenario: Give an assigned desktop a 30px top bar and a viewport that is 20px tall while a split is being collapsed. Layout offsets the inner desktop by 20px, but a float at y=15 subtracts 30px before storing y. With desktop clamping disabled the new window appears 10px above the drop point.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: float placement has no viewport and uses the unclipped bar
- confidence: sure

## A malformed nested config makes diagnostics say active flat keys are ignored
- where: src/layout/inner-config.ts:33 (compositeSpec)
- scenario: Configure desktopStrategy(gridStrategy) with flat cols: 3 and a stale inner: null. The checker says cols is ignored because inner is set, but innerConfig rejects null and passes the flat bag to grid, which uses three columns. The diagnostic disagrees with the documented legacy fallback.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: testing nested key presence instead of whether nested config is usable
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

<!-- done: 14 findings, files read: 10 -->
