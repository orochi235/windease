## Flowed pages repeatedly lay out almost the entire remaining collection
- where: src/layout/page.ts:182 (paginate)
- scenario: Put 1,000 cards in the documented flowed grid with a one-cell viewport. Page 0 tries prefixes of length 1,000 down to 2 before taking one card, and page 1 starts again at 999. A single layout or page switch attempts about half a million layouts, with slices containing about 333 million item references in total. This also runs for live drag previews. A small page should keep a large collection navigable.
- evidence: read
- severity: high
- fix: src/layout/grid/strategy.ts, src/layout/strip/strategy.ts
- size: design
- cause: descending prefix search restarted across the entire suffix for every page
- confidence: sure

## Bounded justified layout can return an empty page for photos that fit
- where: src/layout/justified.ts:157 (justifiedStrategy.layout)
- scenario: With `overflowMode: 'unplaced'`, use a 400×100 bin, `rowHeight: 100`, `minRowHeight: 75`, `gap: 16` and photos with aspects 2 and 4. The scorer picks separate rows because the combined 64px row misses the soft 75px floor. The first planned row is 200px high, so the bin shows neither photo. The first photo alone fits at 100px via the documented last-row rule, and both fit together if the bin's hard height takes precedence over the soft floor.
- evidence: read
- severity: medium
- size: function
- cause: page height checked only after optimizing unbounded rows
- confidence: sure

## A page's only card can be refused a free cell on its own page
- where: src/layout/page.ts:132 (shownWithSource)
- scenario: Use an assigned 2×1 grid with `maxItems: 2`, `drop: { cell: true }`, two cards on page 0 and one card on page 1, with no explicit minimum page count. Show page 1 and drag its only card to the adjacent empty cell. The cell hit test sees page 1 and finds the free cell, but same-parent cell drops also run `canAccept`. The capacity check excludes the source from the page count, clamps the shown page to 0, then tests a three-card drop against that full page. The card should be able to move within page 1.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: capacity clamping treats an incumbent source as an arrival
- confidence: sure

## Repositioning the only floating window on a page sends it to an earlier page
- where: src/layout/page.ts:298 (pageFloat)
- scenario: Use assigned `pageStrategy(desktopStrategy())` with one window on page 0 and one on page 1, no explicit `pages`, and page 1 showing. Call the public `floatNode` with the latter window, its existing parent, and new coordinates. `floatPlacementFor` excludes that window from the hook's items, so the hook clamps page 1 to 0 and patches the window's page along with its coordinates. The same-parent move should reposition it on the page the caller is looking at.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: float hook infers page count from siblings with the incumbent omitted
- confidence: sure

## A top page bar shifts bottom-sticky geometry twice
- where: src/layout/page.ts:258 (shiftInset)
- scenario: Wrap a strategy that returns a bottom-sticky 20px item at the bottom of its viewport in an assigned page with a 20px top bar and a 100px viewport. The page correctly translates the item's y from 60 to 80, but also changes its zero trailing inset to 20. At scroll zero, `stuckRect` then clamps the item to y=60, leaving a 20px gap at the bottom. This arises with a bottom-mirrored desktop icon grid carrying a sticky row, and applies to its sticky seams too. The bottom edge of the page body and the outer viewport is the same.
- evidence: read
- severity: medium
- size: function
- cause: leading offset applied to an inset measured from the trailing edge
- confidence: sure

## Flowed pages silently bypass the wrapped strategy's dedicated preview
- where: src/layout/page.ts:209 (paginate)
- scenario: Wrap a bounded custom grid whose regular `layout` produces a plain grid and whose `getDropPreview` highlights the landing cell using the cursor. The wrapper exposes `getDropPreview`, but in flowed mode it calls the plain layout directly and forces `isPreview: true`, so the accepted preview silently loses the highlight. The same inner strategy supplies its highlight under assigned mode. Pagination can pick the visible items first and still run the wrapped preview for a candidate on that page.
- evidence: read
- severity: low
- size: function
- cause: flowed branch bypasses the selected inner preview runner
- confidence: sure

## Repel can reject all spots at the configured drift limit
- where: src/layout/repel.ts:95 (repelStrategy.layout)
- scenario: Two 20.2×20.2 items want (100, 100), with `gap: 0` and `drift: 20.2`. The four nearest clear spots are exactly one item width or height away, so the second item should move. Subtracting either computed edge from 100 yields 20.200000000000003, and the candidate filters discard every clear spot. The items overlap even though these are ordinary fractional layout pixels.
- evidence: read
- severity: low
- size: line
- cause: exact drift comparisons at rounded candidate coordinates
- confidence: sure

## The packing documentation promises sorting preserves which items fit
- where: src/layout/pack.ts:82 (packQueue)
- scenario: Pack 50×60, 50×60 and 100×70 cards in that order in a 100×100 shelf with `overflowMode: 'unplaced'`. Default order places the first two, but `sort: 'width'` places only the last card. README's “Sorting before packing” says sorting never changes which items are placed, despite documenting bounded packing in the same section.
- evidence: read
- severity: low
- fix: README.md, docs/concepts.md
- size: line
- cause: documentation describes result ordering as a guarantee about capacity
- confidence: sure

## A capped fill pane leaves usable strip space empty beside an uncapped share
- where: src/layout/resize.ts:122 (clampExplicitSizes)
- scenario: In a 600px strip, give two panes width share 0.25 each, cap the first at 50px, and cap a third pane with no share at 100px. The result is 50px, 150px and 100px, with 300px unused even though the second pane is uncapped. The README's share contract says that space freed by a capped share can remain empty only when every share is at its cap. At least the first pane's unused 100px should be available to the uncapped share once the fill pane reaches its limit.
- evidence: read
- severity: medium
- size: function
- cause: unused fill budget is never offered back to uncapped shared panes
- confidence: sure

## Composite config checking rejects a working flat inner option with a shared key
- where: src/layout/inner-config.ts:67 (compositeSpec)
- scenario: Use `desktopStrategy(gridStrategy)` with legacy flat `{ cols: 1, cell: { h: 50 }, overflowMode: 'unplaced' }` for its icon layer. The grid receives that bag and uses `'unplaced'`. The composite's diagnostic still reports this value as invalid because merging the specs replaces grid's overflow choices with desktop's `'clip' | 'scroll'`. The accepted flat form should either validate both consumers' supported values in this case or diagnose the separate effects accurately.
- evidence: read
- severity: low
- size: design
- cause: outer option spec replaces the inner spec even in flat mode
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

<!-- done: 10 findings, files read: 10 -->
