## An unknown packing sort can throw instead of preserving item order
- where: src/layout/pack.ts:57 (sortKeys)
- scenario: Set the config bag to `sort: '__proto__'` with two sized tiles. Lookup returns Object.prototype and the sorting comparator calls it as a function. Unknown keys are supposed to fall back to item order.
- evidence: read
- severity: low
- fix: src/layout/pack.ts
- size: line
- cause: inherited property lookup in the comparator table
- confidence: sure

## Repel ignores legacy placement size while still reading legacy position
- where: src/layout/item-place.ts:8 (itemSize)
- scenario: A hand-built LayoutItem using deprecated `meta: { x: 20, y: 30, size: { w: 100, h: 80 } }` has its position recognized by repel but is returned unplaced for having no size. The legacy placement contract applies to both.
- evidence: read
- severity: medium
- fix: src/layout/item-place.ts
- size: line
- cause: size bypasses the placement compatibility accessor
- confidence: sure

## Justified pockets place bounded spill outside the bin
- where: src/layout/pack.ts:285 (packPocketPass)
- scenario: Lay out a 100×100 photo and a 20×20 thumbnail in a 100×100 justified container with rowHeight 100, pocket 40×40 and overflowMode 'unplaced'. The photo fills the bin. The thumbnail is then placed below it because the spill pass ignores the height bound. The documented bounded pocket behavior calls for the thumbnail to be unplaced.
- evidence: read
- severity: medium
- fix: src/layout/pack.ts
- size: function
- cause: bounded geometry is checked for the pocket pass only
- confidence: sure

## A zero-sized measurement hides a tile despite a usable preferred size
- where: src/layout/pack.ts:24 (packSize)
- scenario: A measured tile starts with empty content measuring 0×0 and has preferredSize 100×80. The natural-size adapter forwards the zero measurement and the packer withholds the tile despite the usable preferred size. Justified also loses the fallback aspect from the preferred size.
- evidence: read
- severity: medium
- fix: src/layout/pack.ts
- size: function
- cause: natural size wins before its dimensions are validated
- confidence: sure

## Assigned-page acceptance allocates every intervening page on each pointer move
- where: src/layout/page.ts:117 (shownWithSource)
- scenario: In a capped page(grid), one child assigned page 999 or a container declaring 1,000 pages allocates 1,000 arrays on every drag acceptance check, even when only a few children exist. Finding the shown page and filtering its children needs to scale with item count only.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: acceptance builds the dense layout page table
- confidence: sure

## Same-page cell hit testing moves the dragged item before measuring the grid
- where: src/layout/page.ts:119 (shownWithSource), src/layout/page.ts:449 (cellAt)
- scenario: In an assigned 2×2 grid with A, B, C in flow order on the shown page, test A's current top-left cell while dragging A. Page passes B, C, A, so grid lays out B in A's visible cell and rejects that drop cell. Grid needs the actual visible order and already ignores A in its occupancy check.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: prospective acceptance items are reused as rendered hit-test items
- confidence: sure

## Page grid track drags write config the inner layout never reads
- where: src/layout/page.ts:306 (pageStrategy)
- scenario: Page-wrap a resizable grid with named track sizes under inner.tracks, then drag a track seam. The forwarded grid hook writes tracks at the parent config root, while page reads inner.tracks on the next layout. The seam stays at its old size.
- evidence: read
- severity: medium
- fix: src/layout/page.ts, src/layout/forward.ts, src/layout/grid.ts
- size: design
- cause: forwarded config reads are scoped but config writes are unscoped
- confidence: sure

## Page drops the wrapped strategy's live pointer input
- where: src/layout/page.ts:335 (compose)
- scenario: Wrap a pointer-reactive warp strategy with page. Moving the pointer over the visible page still draws the static warp because neither normal layout nor the preview path passes the pointer through to the inner strategy.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: the wrapper omits the transient pointer from the inner input
- confidence: sure

## Top switcher offset is missing from the inner preview cursor
- where: src/layout/page.ts:193 (paginate)
- scenario: With a 30px top switcher, an insert cursor at y=80 reaches a cursor-sensitive inner preview as y=80 even though it is 50px down the inner area. The resulting preview is shifted down again with the placements, while cell hit testing uses the correctly translated point.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: preview cursor is passed in the wrapper's coordinate frame
- confidence: sure

## Page-wrapped strips lose their hidden-pane reveal handles
- where: src/layout/page.ts:335 (compose)
- scenario: Wrap a strip configured with overshoot 'hide' in page and hide a pane using its resize gesture. The host passes the hidden pane and its slot to page. Page drops that input, so the strip never emits the handle that would reveal the pane.
- evidence: read
- severity: medium
- fix: src/layout/page.ts, src/layout/forward.ts, src/layout-node-adapter.ts
- size: design
- cause: pagination forwards only visible children and omits hidden slot metadata
- confidence: sure

## A top page bar leaves sticky insets in the inner coordinate frame
- where: src/layout/page.ts:343 (compose)
- scenario: Put a sticky first row inside a vertically scrolling grid with a 30px top page bar. The row starts at y=30 but keeps its inner y inset of 0, so it scrolls away from its reserved inset before sticking. Sticky track handles with a y inset have the same mismatch.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: rects are translated but sticky inset coordinates are copied unchanged
- confidence: sure

## A nested page switcher changes the outer page
- where: src/layout/page.ts:392 (reduce)
- scenario: Use page(page(grid)) with a switcher on each level. Both levels emit page:0, page:1 and so on. Clicking the inner second-page button switches the outer page because the outer reducer claims every ID with that prefix.
- evidence: read
- severity: low
- fix: src/layout/page.ts
- size: function
- cause: inner and outer affordances share the same dispatch namespace
- confidence: sure

## Wrapping a column packer drops its conflict diagnostics
- where: src/layout/inner-config.ts:26 (compositeSpec), src/layout/page.ts:377 (pageStrategy)
- scenario: A column packer configured with both cols and columnWidth reports the conflict on its own. Put the same keys under inner in page or desktop, or pass them flat through desktop, and the host accepts both without reporting that one loses. The wrappers keep its field spec but drop its conflict rules.
- evidence: read
- severity: low
- fix: src/layout/inner-config.ts, src/layout/config-check.ts, src/layout/page.ts
- size: design
- cause: nested specs carry field definitions without conflict rules
- confidence: sure

## Floating uses a stored page that may differ from the page shown
- where: src/layout/page.ts:236 (pageFloat)
- scenario: Switch to the fourth assigned desktop, then reduce pages to one with no children on later pages. Layout shows the first desktop while state still holds 3. A headless floatNode call without a ContainerHost writes page 3, recreates the fourth desktop, and changes what is shown instead of landing on the visible first desktop.
- evidence: read
- severity: medium
- fix: src/layout/page.ts, src/layout-types.ts, src/tear.ts
- size: design
- cause: the float hook has the stored page but cannot compute the clamped page from destination children
- confidence: sure

## A forwarded landing hook receives the old page assignment
- where: src/layout/page.ts:419 (land)
- scenario: With three assigned pages and page 1 shown, move a child carrying page 2 into page(customStrategy). Page patches the store to page 1, then the custom land hook receives the old layout-item snapshot, whose incoming child still belongs to page 2 and is filtered out. A hook that initializes state for arrivals using items cannot find the child it was called for.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: forwarded landing uses the pre-patch layout-item snapshot
- confidence: sure

## Assigned slow previews forward a global insert index into page-local items
- where: src/layout/page.ts:193 (paginate)
- scenario: Insert at global index 3 into a list whose first two children belong to other pages. The ghost is at index 1 in the inner items, but the slow preview still tells the wrapped strategy to use index 3. The fast path recomputes the local index, so an inner strategy that honors insertIndex can show different positions on the two paths.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: the preview index is not remapped after filtering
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

<!-- done: 15 findings, files read: 10 -->
