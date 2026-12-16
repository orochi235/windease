## Assigned-page reorder checks can count the dragged child on a different page
- where: src/layout/page.ts:212 (shownWithSource)
- scenario: An assigned pager wraps a grid with maxItems 2. Page 0 has two children and page 1 has one child, with no fixed pages count. Drag the only child on page 1 within the same parent. The insert acceptance check excludes that child when counting pages, clamps the shown page to 0, and asks the grid to accept three children. The same mismatch happens with a fixed page count if the user switches to a full page during a drag. The preview and commit keep an incumbent's assignment, so capacity should be checked on its original page.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/layout-types.ts
- size: design
- cause: acceptance has no distinction between an arrival and a reorder
- confidence: sure

## A flowed pager overrides the desktop's clip setting
- where: src/layout/page.ts:76 (boundedOptions)
- scenario: Use pageStrategy(desktopStrategy()) in flowed mode with inner.overflowMode set to 'clip'. Put a window wider than the desktop body on the page. The pager replaces 'clip' with 'unplaced', a value desktop does not support. Desktop still places the window and reports overflow as if scrolling were enabled, so the pager changes clipping without gaining any pagination capacity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional substitution of a strategy-specific overflow mode
- confidence: sure

## Paging marks tiled children as floating when they dock into a stack
- where: src/layout/page.ts:409 (pageFloat)
- scenario: Wrap floatingStrategy(gridStrategy) in an assigned pager, then drag a tiled child with placement.page set into a tear-enabled stack. The pager drops the wrapped hook's floats predicate, so the drag engine treats the tile as a floating source and uses float docking, which clears the child's page key. With the wrapped predicate the tile takes the ordinary move path, which carries that key.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted float predicate
- confidence: sure

## An assigned pager reports withheld children as visible to focus projection
- where: src/layout/page.ts:667 (pageStrategy.shownChildren)
- scenario: Use an assigned pager around columnStrategy with overflowMode 'unplaced' on a measured 200×100 body. Give one child a 200×100 preferred size and put a second equally sized child on the same page. Layout withholds the second child, but shownChildren reports both because column has no visibility hook. When the focused child in a different root is hidden, focus successor can choose this withheld child as the first focusable leaf of the pager if its placed child is non-focusable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback visibility uses page membership rather than measured placements
- confidence: sure

## Flowed pagination can stall on a large justified gallery
- where: src/layout/page.ts:268 (paginate)
- scenario: Open a flowed pager over justifiedStrategy with 3,000 square photos, a 1,000×600 body and the default zero gap. Once the preferred rows exceed 600px, each prefix still passes the probe because the bounded fallback can squeeze every photo into a single row below the soft minimum. The pager reruns that fallback on every growing prefix. With zero gap the fallback scans nearly every start/end pair for each prefix, amounting to billions of iterations before the page renders.
- evidence: read
- severity: medium
- fix: src/layout/justified.ts
- size: design
- cause: linear prefix probing repeatedly runs a quadratic bounded layout
- confidence: sure

## Bounded justified layout shrinks rows more than needed to fit
- where: src/layout/justified.ts:57 (fittingRows)
- scenario: Lay out six square photos in a 600×350 bin with rowHeight 200, minRowHeight 100, zero gap and overflowMode 'unplaced'. The preferred two rows of three need 400px, so the bounded fallback runs. Four photos at 150px followed by two at 200px fit inside the band and are closer to the target heights. The fallback chooses one row of six at 100px because it minimizes used height even when all items fit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: bounded fallback ranks equally long prefixes by total occupied height
- confidence: sure

## A second flat wrapper hides config errors from the innermost strategy
- where: src/layout/inner-config.ts:112 (compositeSpec)
- scenario: Configure floatingStrategy(desktopStrategy(columnStrategy)) with a flat overflowMode of 'clip' and no inner bag. All three receive that flat bag and column does not accept 'clip'. The desktop-plus-column strategy alone diagnoses this exact config, but placing it under floating drops the shared-field registration that checks the column's spec, so the invalid value reaches column without a diagnostic.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts
- size: function
- cause: flattening a composite spec carries field definitions without their shared-field registrations
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/placement-of.ts
src/layout/placement-proposal.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts

<!-- done: 7 findings, files read: 11 -->
