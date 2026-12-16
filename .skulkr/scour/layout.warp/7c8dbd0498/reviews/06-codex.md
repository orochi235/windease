## Swell grows the footprint but leaves turned content at its original size
- where: src/layout/warp.ts:458 (swell)
- scenario: Wrap a strip of turned cards with swell({ gain: 2 }) and hover over a card. Its placement and hit region expand, but the renderer still sizes the rotated card from the original rect.turn.w and rect.turn.h. The card moves without magnifying, while an unturned neighbor magnifies.
- evidence: read
- severity: medium
- fix: src/layout/warp.test.ts
- size: function
- cause: stale turn dimensions
- confidence: sure

## Swell's coordinate inverse can send a drop to the wrong grid row
- where: src/layout/warp.ts:475 (swell)
- scenario: Wrap a fixed two-row grid with swell({ reach: 120, lift: 28 }). With 100px cells and the pointer at x=1, the first column's first-row tile shifts upward by about 17px because its center is 49px from the pointer. Dropping that tile at (1, 80) is still inside its drawn rect, but the inverse adds the full 28px at the cursor and gives grid.cellAt y=108, selecting the empty second row instead of the source cell.
- evidence: read
- severity: medium
- fix: src/layout/warp.test.ts
- size: function
- cause: per-rect center falloff versus per-point falloff
- confidence: sure

## Warped tab tears can land away from the drop cursor
- where: src/layout/warp.ts:794 (warp.float.place)
- scenario: Tear a 60px-tall tab into a 200px-tall desktop wrapped with tilt({ tilt: 1 }) at viewport y=80. The wrapper point-inverts y to about 96. Tilt draws the window's top using the projection scale at its bottom edge, so the new top renders at about y=87 instead of y=80.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts, src/layout/warp.test.ts
- size: design
- cause: point inverse used for a size-dependent rect transform
- confidence: sure

## An idle swell changes clipped desktop overflow
- where: src/layout/warp.ts:748 (warp.compose)
- scenario: Wrap a desktop with swell({ gain: 2 }), omit the pointer, and use overflowMode: 'clip' with a 100px window positioned 50px inside the right edge. Swell returns the desktop's result untouched, but compose adds 50px of overflow, causing a host using overflowStyle to allocate scrollable space the clip mode suppressed.
- evidence: read
- severity: medium
- fix: src/layout/warp.test.ts
- size: function
- cause: overflow measured even when the pass made no change
- confidence: sure

## Warping detaches a trailing sticky seam from its pane
- where: src/layout/warp.ts:155 (mapResult)
- scenario: Wrap desktopStrategy(stripStrategy) with a lift-only swell. Configure iconFrom: 'top-right' and an inner scrolling strip with a sticky first pane. A 100px sticky pane at the right edge has its seam about 98px in from that edge. Even though lift changes only y, mapResult recomputes the seam's x inset as roughly -2px using leading-edge math. When stuck, the seam goes to the right edge instead of following the pane's left edge.
- evidence: read
- severity: medium
- fix: src/layout/warp.test.ts
- size: function
- cause: trailing sticky inset treated as a leading inset
- confidence: sure

## Tilt projects window handles away from their window edges
- where: src/layout/warp.ts:141 (mapResult)
- scenario: Use tilt({ tilt: 1 }) around a desktop with drag and resize enabled, in a 400×200 viewport. A 100×100 window at (0, 40) draws with its left edge at about x=46, but its 24px title drag band starts at about x=81. The title band's own bottom drives its scale, leaving the left part of the drawn title unavailable to drag and moving the band toward the wrong window.
- evidence: read
- severity: medium
- fix: src/layout/warp.test.ts
- size: function
- cause: child-bound affordance projected independently of its child
- confidence: sure

## Tilt overrides the desktop's always-on-top ordering
- where: src/layout/warp.ts:315 (tilt.apply)
- scenario: In a tilted 400×400 desktop, overlap a normal window whose bottom is at y=100 with a layer: 'top' window whose bottom is at y=260. Tilt replaces both desktop ranks with their depth fractions. The React renderer rounds the normal window's 0.75 to 1 and the top window's 0.35 to 0, so the normal window covers the always-on-top window in the overlap.
- evidence: read
- severity: medium
- fix: src/layout/warp.test.ts
- size: function
- cause: base stacking rank overwritten by perspective depth
- confidence: sure

The frozen commit has no `src/layout/strip.ts` entry. Its strip implementation is in `src/layout/strip/`, outside the listed finding scope.

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 7 findings, files read: 3 -->
