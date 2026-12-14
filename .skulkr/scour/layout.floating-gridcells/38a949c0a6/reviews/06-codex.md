## Floating layout omits overflow from the rectangles it adds
- where: src/layout/floating.ts:402 (compose)
- scenario: Put a 400×200 floating panel in a 300×150 container with no inner strategy. The clamped origin is (0,0) and the panel still measures 400×200, but the result reports no overflow. LayoutResult should report the 100px horizontal and 50px vertical excess of the placed content.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: returns only the inner strategy's overflow
- confidence: sure

## A floating child with an inherited object key bypasses its default anchor
- where: src/layout/floating.ts:381 (compose)
- scenario: After dragging one panel so the host has saved floating state, register and show a new floating panel with asNodeId('constructor') and a preferred size. State lookup returns the inherited Object constructor, bypassing seed. Its undefined anchor resolves as bottom-right instead of the default bottom-left. On the first corner drag, the stale-position checks compare against undefined coordinates, so the new position becomes NaN.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked prototype lookup for child IDs
- confidence: sure

## A filled floating panel separates from its sticky pane when the container scrolls
- where: src/layout/floating.ts:381 (compose)
- scenario: Wrap a scrollable grid with a sticky heading row and drag a floating panel onto a heading with snap: 'fill'. Scroll the container. The heading stays at the top, but the floating panel and its drag handle scroll away because neither inherits the pane's sticky inset. The panel should continue to fill the bound pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pane binding copies the layout rectangle but drops its sticky inset
- confidence: sure

## Forwarded gestures mix the wrapper's layout pointer with inner coordinates
- where: src/layout/forward.ts:120 (forwardInner)
- scenario: Put a pointer-sensitive warp inside pageStrategy with a top page bar. During layout the page subtracts the bar height from the pointer. On a drag it subtracts that height from payload.point only, so the inner warp's invertEvent reads layoutPointer in the outer frame and inverts against a different deformation than the one it displayed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default event mapping only translates payload.point
- confidence: sure

## Compact grid reservation can spend the last slot ahead of a pinned child
- where: src/layout/grid-cells.ts:84 (reserveCells)
- scenario: Configure cols: 3, maxItems: 1, compact: 'up', with a pinned flowing child and an unpinned explicitly celled child. The compact pass fills the sole slot with the celled child before the pinned child is considered. The equivalent noncompact grid reserves the slot for the pin as intended.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compact capacity selection bypasses the pinned slot budget
- confidence: sure

## Grid resize reach permits intermediate spans that evict siblings
- where: src/layout/grid-reach.ts:204 (largestFit)
- scenario: In a resizable 5-column grid capped at two rows, put a 3×1 explicit block at (0,0), followed by flowing blocks A at 3×1 and B at 2×2. A starts in row 1 and B fits across both rows at columns 3–4. Narrow A by one cell with a keyboard resize. At width 2, first-fit moves A to columns 3–4 of row 0, leaving B nowhere to fit. The fast reach reports a ceiling of 3 and dispatch treats width 2 as safe even though a sibling disappears.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: design
- cause: a scalar maximum is used as a continuous valid range for nonmonotone packing
- confidence: sure

## Grid resize reach ignores columns the grid can add
- where: src/layout/grid-reach.ts:238 (spanReacher)
- scenario: Use rows: 1, maxCols: 4 and resizable: true with two one-cell children. The grid starts at two columns and reach reports a width ceiling of 1 for each child, suppressing both horizontal handles. Setting either span to 2 through placement produces three columns with both children still placed, and span 3 fits in four columns.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: design
- cause: reach probes freeze the current width of an auto-growing grid
- confidence: sure

## Floating over a grid reports a valid floating arrival as a rejected preview
- where: src/layout/floating.ts:352 (compose)
- scenario: Drag a visible panel with floating: true and a preferred size from another parent onto floatingStrategy(gridStrategy). The wrapper's capacity check excludes that panel from the grid count, so the drop can proceed. The fast preview places the incoming panel but strips the preview before calling the grid, leaving the composed result with no isPreview flag. forwardPreview then returns accepted: false and the host receives isPreview: false for a valid drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a wrapper-owned insertion has no preview verdict
- confidence: sure

## Grid packing drops legacy spans from caller-built layout items
- where: src/layout/grid-cells.ts:39 (clampSpan)
- scenario: A headless caller that still builds items using deprecated LayoutItem.meta passes { id: 'wide', meta: { span: { cols: 2 } } } to a three-column grid. Grid places a one-column pane, even though the shared placementOf convention reads this legacy bag and grid's resize writer uses that convention. Moving the same bag to placement restores the second column.
- evidence: read
- severity: low
- fix: src/layout/grid/dims.ts
- size: function
- cause: direct placement reads skip the legacy alias
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/grid-cells.ts
src/layout/grid-drop.ts
src/layout/grid-reach.ts

<!-- done: 9 findings, files read: 6 -->
