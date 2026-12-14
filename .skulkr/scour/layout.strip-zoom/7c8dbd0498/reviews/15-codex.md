## Swell leaves a scrollbar after shrinking overflowing content to fit
- where: src/layout/warp.ts:791 (deformedOverflow)
- scenario: A 100px-wide scrolling strip contains a 120px fixed pane. With horizontal swell at x=0, gain 0.5 and reach 100, its right edge moves to 95px and its left edge stays at 0. The result still reports 20px of right overflow even though the content now fits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow adjustment clamps reductions to zero
- confidence: sure

## Tearing out a tab under tilt places its window away from the drop point
- where: src/layout/warp.ts:949 (warp)
- scenario: Tear a 100×100 tab into a 400×400 tilted desktop at (100, 100) with tilt 1 and the default horizon. The point inverse stores the desktop position (0, 100), but tilt projects the window using its bottom edge at y=200 and draws its top-left at about (67, 100). The tab's corner should land at (100, 100).
- evidence: read
- severity: medium
- fix:
- size: design
- cause: point inverse used for a size-dependent rectangle transform
- confidence: sure

## Nesting a tilt wrapper around swell changes scroll extent
- where: src/layout/warp.ts:902 (compose)
- scenario: Compare warp(warp(base, [swell]), [tilt]) with warp(base, [swell, tilt]) for a pane starting at y=0 in a 400px-tall viewport. With tilt 1 and default horizon, a screen pointer at y≈61.54 maps to y≈20. Vertical swell with gain 2 and reach 40 reserves 15px of top overflow in the nested form and 20px in the flat form, even though the drawn placements match.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested content keeps a viewport-inverted pointer that the flat overflow path skips
- confidence: sure

## A tilted grid can reject the visible area of an empty cell
- where: src/layout/warp.ts:981 (pointOnCell)
- scenario: In a 400×400 grid with 100px cells, tilt 1 and default horizon, occupy cell (0, 0) and leave (1, 0) empty. The first row's drawn boxes start at y≈42.86 and the empty slot starts at x≈142.86. An incoming item at (146, 50) is inside that slot, but the point inverse maps it to (92, 0). The fallback treats it as a missed hit on the occupied cell, so the empty slot refuses the drop.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: empty-cell hit testing uses a point projection while drawn cells use their bottom-edge frame
- confidence: sure

## Tilting a swelled grid in an outer wrapper splits its handles at stale row boundaries
- where: src/layout/warp.ts:312 (splitGridSeams)
- scenario: Wrap a tracked grid with a vertical swell and then wrap that strategy with tilt. With 100px rows, gain 2, reach 100 and the swell centered on the first row boundary, the inner warp moves the first row's top from 0 to -50. The outer warp still starts the first seam segment at y=0 before projecting it, leaving the first row's divider partly uncovered. A single warp with the same two passes splits the handle before swell and keeps the segment with the row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: warp maps the seam rect but carries the original grid band coordinates forward
- confidence: sure

Audit scope note. The frozen commit lacks src/layout/strip.ts. Commit b38afe28b00588d5bc075905003cc0efe3938934 split it into src/layout/strip/. The review scope lists the old path.

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 5 findings, files read: 3 -->
