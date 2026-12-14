## A zero content measurement makes a sized desktop or repel item disappear
- where: src/layout/item-place.ts:17 (itemSize)
- scenario: A desktop window or repel item has a preferred size of 240×160 and uses content measurement. When its measured wrapper has zero height, the ResizeObserver path supplies that height to the strategy. The measurement wins by presence and then fails the positive-size test, so the item goes to unplaced despite its usable preferred height. A usable preferred size should still supply the missing extent, as the packers already do for unusable measurements.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measured axes selected before checking usability
- confidence: sure

## Nested config can trigger an ignored-key warning from an inactive flat branch
- where: src/layout/inner-config.ts:70 (compositeSpec)
- scenario: In floating(grid), use { cols: 2, rows: 3, inner: { rows: 3 } }. The active grid reads inner.rows without any cols override. The checker correctly identifies the flat keys as ignored when inner is set, but also says rows is ignored when cols is set. Both participants in that second diagnostic are inactive, and the grid actually uses the three requested rows.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: flat ignored rules stay active in nested mode
- confidence: sure

## A cell move on the last assigned page can be rejected against the previous page
- where: src/layout/page.ts:134 (shownWithSource)
- scenario: Use an assigned page(grid) with drop.cell enabled and maxItems 2. Page 0 has two cards and page 1 has one card. With page 1 shown, drag its card to a free cell on the same page. cellAt resolves the cell using page 1, but canAccept excludes the only page-1 card from the page count, clamps the shown page to 0, and adds the card to page 0's full grid. The engine calls canAccept for same-parent cell drops, so it rejects a move that fits on page 1.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: acceptance cannot distinguish a same-parent move from an arrival
- confidence: sure

## Flowed pages repeatedly lay out almost the entire collection to find a short page
- where: src/layout/page.ts:183 (paginate)
- scenario: Use a flowed launcher grid with 1,000 app items and eight items per page. To find page 0 the wrapper tries prefixes of length 1,000 down to eight. It restarts from almost the full remaining length for every later page, making about 62,000 inner layouts in one wrapper call. Each probe also slices the prefix and the grid processes its items. Resizing or previewing that ordinary paged collection can stall the UI, even though the shown page contains only eight items.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: descending full-suffix probes restart for every page
- confidence: sure

## A page bar offsets vertical sticky insets from the wrong edge
- where: src/layout/page.ts:258 (shiftInset)
- scenario: Wrap desktop(grid) with bottom-origin icons and a sticky grid row in a page. In a 100px viewport with a 20px top bar, the mirrored inner layout makes the row trailing-sticky with a zero bottom inset. The wrapper adds 20px to that inset, so the host holds the row 20px above the bottom of the body. Placements and sticky affordances should use the amount reserved on the edge each inset names.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sticky inset translation uses top offset for both edges
- confidence: sure

## Assigned-page arrivals run the inner layout after the move already mutated the store
- where: src/layout/page.ts:371 (landOnShownPage)
- scenario: Attach a ContainerHost for page(customStrategy) before its first viewport measurement. The custom layout requires a positive viewport for its geometry. Move a child from another parent into the assigned page during setup. To get the page number, land calls paginate, which calls the custom layout with a synthetic 0×0 viewport. The custom layout throws even though the page number needs only child assignments. The child has already moved and the page patch never runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement-only page selection invokes inner layout in the move hook
- confidence: sure

## A top page bar leaves inner top overflow in the wrong coordinate space
- where: src/layout/page.ts:487 (compose)
- scenario: Put an unclamped desktop window at y = -12 inside an assigned page with a 20px top bar. The desktop reports 12px of top overflow in its local area. Page shifts the actual window to y = 8 in its own viewport but passes through the 12px top overflow, so a scrolling host is told to make room above the viewport even though the window starts inside it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflow copied across a coordinate translation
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

<!-- done: 7 findings, files read: 10 -->
