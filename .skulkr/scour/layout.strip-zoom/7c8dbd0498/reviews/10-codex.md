## Moving the pointer gives a clipped desktop a scroll extent
- where: src/layout/warp.ts:671 (withDeformedOverflow)
- scenario: Wrap a desktop configured with `overflowMode: 'clip'` in `swell({ gain: 2 })`. A window extending 50px past the right edge has no reported overflow while the pointer is absent. Move the pointer into the container, with the window outside the swell radius so its width stays the same. The warp reports overflow from the union of all drawn windows, overriding the desktop's explicit clip policy.
- evidence: read
- severity: medium
- size: design
- cause: missing distinction between clipped content and absent overflow
- confidence: sure

## Swell can move the child under the cursor away from it
- where: src/layout/warp.ts:476 (swell)
- scenario: In a row of 40px-high cards, put the pointer at the center of a card and apply the README example `swell({ reach: 150, gain: 1.18, lift: 26 })`. The card's center moves 26px up and its half-height grows to 23.6px, putting the entire drawn card above the pointer. The README says the child under the pointer stays under it.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: documented fixed point applies only along the main axis
- confidence: sure

## Tearing a tab into a tilted desktop drops its corner away from the cursor
- where: src/layout/warp.ts:834 (warp.float.place)
- scenario: Tear a 100×100 tab from a stack into a 400×400 desktop wrapped in `tilt({ tilt: 1 })`, dropping at local (100, 200). Point inversion stores (60, 240). Layout projects the new window using its bottom at y=340, so its drawn top-left is approximately (78, 222). The tear contract puts the drawn top-left at the cursor. Different tear heights produce different errors at the same drop point.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: point inverse used for a size-dependent rectangle transform
- confidence: sure

## A tilted grid puts column resize handles away from the track edges
- where: src/layout/warp.ts:169 (mapResult)
- scenario: In a 400×400 grid with two 100px-high rows and a tracked column boundary at x=100, apply `tilt({ tilt: 1 })`. The full-height track seam uses the depth at y=200 and centers at about x=133. The first row's pane uses the depth at y=100 and ends at about x=143. The handle misses the first row's divider because only child-associated handles use the pane frame.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts
- size: design
- cause: one affine frame for a seam across multiple depths
- confidence: sure

## Tilt makes stacked tab bars overlap and disagree with their band
- where: src/layout/warp.ts:186 (mapResult)
- scenario: Wrap a stack with two 60px top bars in `tilt({ tilt: 1, horizon: 0.5 })` in a 400×400 viewport. The band and its two bars are each projected using their own bottom edge. The first bar ends near y=124 and the second starts near y=118. A host drawing the advertised geometry gets overlapping hit regions and different horizontal edges for bars that should partition one band.
- evidence: read
- severity: medium
- fix: src/layout/channel-rects.ts, src/layout/stack.ts
- size: design
- cause: related channel rectangles projected in independent frames
- confidence: sure

## Nesting warps makes viewport-only tilt affect swell's scroll extent
- where: src/layout/warp.ts:788 (warp)
- scenario: In a 300×300 strip, lay out three 100×100 panes at the top and hover at x=280. With `tilt({ tilt: 1 })` followed by `swell({ reach: 40, gain: 2 })`, a single warp measures content with tilt omitted and reports 15px of right overflow. Composing the same passes as `warp(warp(stripStrategy, [camera]), [bulge])` draws the same panes but reports no overflow. The outer warp measures from already projected panes whose right edge reached only x=240 before swell.
- evidence: read
- severity: medium
- size: design
- cause: viewport-only transform metadata lost across a wrapper boundary
- confidence: sure

## A mirrored sticky pane's seam loses its trailing-edge anchor under swell
- where: src/layout/warp.ts:181 (mapResult)
- scenario: Use a strip with a 100px sticky first pane as a desktop's icon layer, mirror it with `iconFrom: 'top-right'`, and swell the pane to 150px. The seam is on the pane's left edge, so the sticky seam's inset from the viewport's right edge should grow from roughly 100px to 150px. The warp instead writes an inset near zero, the seam's offset from the pane's left edge. The pane sticks to the right as the rest scrolls while the seam drifts away from its edge.
- evidence: read
- severity: medium
- size: function
- cause: trailing sticky inset rebuilt as a leading inset
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 7 findings, files read: 3 -->
