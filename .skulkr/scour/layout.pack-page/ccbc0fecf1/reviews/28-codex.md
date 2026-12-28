## Flowed pagination skips a fitting prefix between exponential probes
- where: src/layout/page/paginate.ts:195 (flowedPageLength)
- scenario: Wrap a custom strategy that displays one fixed triptych per page and reports every item unplaced unless it receives exactly three items. With four items the pager tries lengths 1, 2 and 4, then gives the first item a singleton page where it is unplaced. The first three should share a page. The inner strategy satisfies the documented contract that all longer prefixes fail after the first rejection following a fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exponential probing assumes a fit persists until the next probe
- confidence: sure

## The page bar can sit beneath an overlapping inner control
- where: src/layout/page/state.ts:67 (switchers)
- scenario: A paged strategy reports a click affordance crossing the bottom bar with rect.z 0 and paintDepth 10. The pager puts its switchers at depth 1 if no other geometry overlaps the bar. The React hit box uses paintDepth 10, so the inner control covers the page switcher where they overlap.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: page switcher layering ignores explicit affordance paint depth
- confidence: sure

## A nested strip's derived cap can override the container's own floor
- where: src/layout/limits.ts:49 (withDerivedLimits)
- scenario: Put a strip with minSize.w 240 inside a horizontal strip, and give the nested strip one child with maxSize.w 120 and no minimum. The inner strip derives a width cap of 120 without a width floor. The merge retains minSize.w 240 alongside maxSize.w 120, and the outer strip's automatic sizing takes the cap. With ample room, the nested strip draws at 120 even though the documented merge resolves conflicting limits at the floor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cap reconciliation is conditional on a derived minimum on the same axis
- confidence: sure

## A gallery of unsized images triggers quadratic work before measurements arrive
- where: src/layout/page/paginate.ts:153 (lengthAfterRefusal)
- scenario: Open a flowed justified gallery of 1,000 images before the adapter has measured them, with no aspect or preferred-size hints. The shortest-row rule returns 0 at every page head because its first item has no usable aspect. The pager probes all the way through the remaining suffix for every singleton, and each full-suffix trial scans all the still-unsized images. This repeats even though the missing aspect already prevents each page head from fitting with any number of siblings.
- evidence: read
- severity: medium
- fix: src/layout/justified.ts
- size: function
- cause: an authoritative no-fit result falls back to probing as if the rule had no answer
- confidence: sure

## Assigned pages lose their grid wrapping width while offscreen
- where: src/layout/page/strategy.ts:266 (compose)
- scenario: An assigned pager wraps a grid with fixed cell width 120 and a text card with height-by-content on page 2. With page 1 shown, assigned pagination supplies no trial for page 2, so the pager gives the unplaced card no measurement width. On first mount with a 400px viewport the React fallback measures it at 400px. The grid gives that same card 120px when page 2 opens, so wrapped text height must be corrected as it comes into view.
- evidence: read
- severity: medium
- fix: src/layout/page/paginate.ts
- size: function
- cause: assigned off-page measurement has neither a page layout nor a width query
- confidence: sure

## Offscreen desktop windows use their icon packer's width rule
- where: src/layout/page/strategy.ts:257 (compose)
- scenario: Use flowed page(desktop(shelf)) with a full first page of icons and a regular window later in child order. Give the window height-by-content, placement.size.w 80, and preferredSize.w 140. While off-page the pager supplies 140 as its wrapping width because the desktop's icon strategy is shelf. When shown, desktop draws that window at its explicit width of 80, where the same content can need more lines.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the innermost pack rule is applied to every child regardless of wrapper routing
- confidence: sure

## Files read

src/layout/inner-config.ts
src/layout/item-place.ts
src/layout/justified.ts
src/layout/layer.ts
src/layout/limits.ts
src/layout/pack.ts
src/layout/page.ts
src/layout/page/config.ts
src/layout/page/paginate.ts
src/layout/page/state.ts
src/layout/page/strategy.ts
src/layout/placement-of.ts
src/layout/placement-proposal.ts
src/layout/preview-items.ts
src/layout/repel.ts
src/layout/resize.ts
src/layout/same-cell.ts

<!-- done: 6 findings, files read: 17 -->
