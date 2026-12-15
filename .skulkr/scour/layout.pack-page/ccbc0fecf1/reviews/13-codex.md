## The last visible row stays stretched when a bounded justified layout drops its tail
- where: src/layout/justified.ts:196 (justifiedStrategy.layout)
- scenario: Use a 240×130 bin with three items of aspect 0.5, rowHeight 100, gap 120, and overflowMode 'unplaced'. The first two items form the only visible row at height 120, although justifyLast is disabled and the pair fits at height 100. The alternate fit finds that same two-item prefix with a ragged row, but the layout discards it because it places no additional items.
- evidence: read
- severity: low
- fix:
- size: function
- cause: last-row rule follows the input tail instead of the placed tail
- confidence: sure

## Bounded justified rows discard the height band even when all items can fit inside it
- where: src/layout/justified.ts:35 (fittingRows)
- scenario: Lay out four square photos in a 300×260 bin with rowHeight 150, minRowHeight 100, and overflowMode 'unplaced'. The preferred two rows of height 150 do not fit, so the fallback chooses a single 75px row. Three photos in a 100px row and one in a ragged 150px row fit all four and honor the minimum. The fallback prefers the shortest result for a given item count regardless of the configured band.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounded fallback ranks equal-length layouts by height alone
- confidence: sure

## The only child on the last assigned page can be refused a free cell on that page
- where: src/layout/page.ts:129 (shownWithSource)
- scenario: Wrap a two-column grid with maxItems 1 in assigned page mode and enable cell drops. Put one child on page 0 and one on page 1, omit the minimum page count, and show page 1. Drag that page's child to its other cell. cellAt finds the free cell on page 1, but canAccept removes the source before counting pages, clamps to page 0, and asks the grid to admit both children. The grid rejects the move even though a same-parent cell drop would leave only one child on page 1.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: acceptance treats same-parent cell moves as arrivals when counting pages
- confidence: sure

## A bottom page bar creates scroll overflow even when all content fits the outer viewport
- where: src/layout/page.ts:522 (compose)
- scenario: In a 100×100 assigned page with a 20px bottom bar, a desktop window at y=70 with height 20 ends at y=90. The inner desktop reports 10px of overflow against its 80px body. The page forwards that overflow, so a React scroll host grows to 110px even though the window and bar both fit inside 100px. The bottom bar's extent should absorb trailing overflow the same way a top bar absorbs leading overflow.
- evidence: read
- severity: low
- fix:
- size: function
- cause: trailing overflow stays in the inner viewport's coordinate frame
- confidence: sure

## A flowed page can skip the wrapped arrival hook before its host has a viewport
- where: src/layout/page.ts:413 (pageStrategy)
- scenario: Attach a ContainerHost for a flowed page before its first setViewport call. Use an inner strategy that needs positive dimensions in layout, as in the requires-viewport strategy in src/container-host.pages.test.ts, and implements land to initialize an arriving child without geometry. Leave one incumbent in the page and move in a child. The wrapper substitutes a 0×0 viewport and probes the incumbent before forwarding land. The probe throws, the event emitter logs it, and the move completes without the arrival hook running, even though land explicitly accepts a null viewport.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing viewport is passed to the pagination probe as a zero-sized viewport
- confidence: sure

## Composite config validation rejects an overflow mode its flat inner config uses
- where: src/layout/inner-config.ts:81 (compositeSpec)
- scenario: Give desktopStrategy(gridStrategy) a flat config with overflowMode 'unplaced' and cell { w: 50, h: 50 }. The grid reads 'unplaced' and uses it to bound the icon layout. The merged config spec exposes only the desktop's 'clip' and 'scroll' values for overflowMode, so the host diagnoses the working grid option as invalid despite support for flat inner keys.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: design
- cause: overlapping specs discard the inner key's allowed values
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
