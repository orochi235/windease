## An arriving window can retain its old page when publication lags
- where: src/layout/page.ts:348 (landOnShownPage)
- scenario: With store throttling, send a window whose published placement is page 0 to page 2 and move it into a desktop showing page 0 while publication is held. The equality shortcut reads the published page 0 and skips the patch. When the move publishes, the window is on page 2 and disappears from the destination desktop that accepted it.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: line
- cause: published placement used to skip a truth mutation
- confidence: sure

## An arrival's old page can switch the desktop during its preview
- where: src/layout/page.ts:204 (paginate)
- scenario: Show page 2, then remove its last child so the stored index stays 2 and the visible page clamps to page 0. Hover a window from another desktop carrying placement.page = 2. The assigned preview counts that old page before clamping and switches the preview to page 2. Acceptance and landing count pages without the arrival, so the drop actually lands on page 0.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: page count includes the ghost's former assignment
- confidence: sure

## A later tall tile can push an earlier fitting tile onto an unnecessary page break
- where: src/layout/page.ts:172 (paginate)
- scenario: Wrap shelfStrategy in flowed mode with inner.sort = 'height' and a 100×100 page. In child order use tiles A and B at 50×40 and C at 100×80. The full-suffix probe packs C first and spills A and B, so page 0 takes A alone. A and B fit side by side on page 0 and C belongs on the next page.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: capacity inferred from packing the entire suffix
- confidence: sure

## Decimal shares can make a strip overflow a width its floors allow
- where: src/layout/resize.ts:229 (shareLeftover)
- scenario: Lay out a strip with 30px available and three panes with shares 0.07, 0.03 and 0.01. Give the first a 21px minimum and the second a 5px maximum. The first pane's minimum breakpoint is 21 / 0.07, but multiplying it back by 0.07 yields 20.999999999999996. The slope omits the first pane and produces widths of about 28px, 5px and 4px. The bounds allow widths of 21.875px, 5px and 3.125px.
- evidence: read
- severity: medium
- fix: src/layout/resize.ts
- size: function
- cause: breakpoint membership tested by multiplying the divided value back
- confidence: sure

## Flowed pages resize their grid using different geometry from the rendered grid
- where: src/layout/page.ts:367 (pageStrategy)
- scenario: Use a flowed 200px-wide grid with two resizable tracks at shares 1 and 3 and panes with 80px minimum widths. The drawn columns are 80px and 120px because page forces unplaced mode. Press Right on the track seam. Dispatch uses squeeze mode and computes starting widths of 50px and 150px, so a keyboard step grows the 50px calculation and the next layout clamps the first column back to 80px. The available keyboard resize should grow the displayed 80px column immediately.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: pagination override applied only to the layout hook
- confidence: sure

## A composite can diagnose mutually exclusive settings in an inactive config bag
- where: src/layout/inner-config.ts:63 (compositeSpec)
- scenario: Configure desktopStrategy(columnStrategy) with flat cols and columnWidth left from an older config and inner: { cols: 3 }. The flat keys are correctly reported as ignored, but the old flat pair also produces a mutually exclusive diagnostic even though neither key participates in the layout and the nested config is valid.
- evidence: read
- severity: low
- fix: src/layout/config-check.ts, src/layout/inner-config.ts
- size: design
- cause: flat conflicts evaluated even when nested config wins
- confidence: sure

## The pocket search can take cubic time on ordinary mixed-size layouts
- where: src/layout/pack.ts:266 (packPocketPass)
- scenario: Enable pocket on a masonry or skyline gallery with many varied photo sizes and a few small badges. The README advertises quadratic work in the placed count. With distinct horizontal and vertical obstacle edges, the helper scans obstacle slices and repeatedly expands each free histogram column across its neighbors. A wide empty band cut into many columns and rows by the photos can therefore take cubic work during a layout.
- evidence: read
- severity: medium
- fix: src/layout/empty-rect.ts
- size: function
- cause: repeated histogram scans and per-row obstacle marking
- confidence: sure

## Repel searches for new positions even when drift is zero
- where: src/layout/repel.ts:93 (layout)
- scenario: Use drift: 0, as in the NoDrift story, with 200 overlapping cards of the same size whose requested x and y each differ by small increments. Any card that collides must stay at its requested position, yet layout still examines the Cartesian product of candidate edges for each card before rejecting the move. There can be over ten million distance evaluations in one layout even though the desired positions are already known.
- evidence: read
- severity: medium
- fix: src/layout/repel.ts
- size: function
- cause: drift limit checked only after candidate search
- confidence: sure

## A second inner config patch in one affordance can undo the first
- where: src/layout/inner-config.ts:37 (innerConfigPatch)
- scenario: Wrap a custom strategy that calls updateContainerConfig twice in one dispatchAffordance callback, first to change a column width and then to write the matching snap interval. With nested config the forwarding proxy passes the original options to both calls, and each becomes a fresh replacement of the entire inner bag. The second update restores the old width while writing the new interval. The same calls on the unwrapped strategy preserve both edits.
- evidence: read
- severity: low
- fix: src/layout/forward.ts
- size: function
- cause: nested merge patches recomputed from dispatch-entry config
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
