## Resizing a seam can partially commit before hitting a third pane's resize lock
- where: src/layout/strip.ts:1352 (stripStrategy.dispatchAffordance)
- scenario: In a 400px neighbor row, A/B/C have preferred widths of 100px and C has lock.resize. Drag A/B by 20px. Pinning the pair would make C fill 200px, so pinRest adds a 100px write for C. The host admits the gesture because the seam lists only A and B. Their writes land before C's write throws, and C then renders at 200px. The lock should be resolved before the first write.
- evidence: read
- severity: high
- fix: src/container-host.ts
- size: design
- cause: indirect writes omitted from resize lock preflight
- confidence: sure

## Resizing a scalar share erases its value on the other axis
- where: src/layout/strip.ts:222 (withShare)
- scenario: Two panes start with scalar shares 0.25 and 0.75, which apply on both axes. Drag their horizontal seam to an even split and switch to a vertical strip. Each stored share now has only w, so the vertical layout loses the previous 25/75 split.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: scalar share omitted when expanding to an axis object
- confidence: sure

## Step rounding can exceed the row extent or violate pane limits
- where: src/layout/strip.ts:270 (stepped)
- scenario: A toolbar with explicit widths 16, 16, and 4 and a 10px step rounds to 20, 20, and 0. The final pane cannot absorb the 4px negative remainder, so a 36px row becomes 40px. With two 14px panes and a 14px maximum on the last pane, the same remainder rule produces 10px and 18px, exceeding the cap.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: rounding remainder assigned to a single pane without checking its capacity
- confidence: sure

## Overlap subtracts the configured gaps twice
- where: src/layout/strip.ts:933 (overlapSpacing)
- scenario: Two 100px panes in a 180px row with gap 20 and overlap mode get a -40px gap, placing the second at x=60 and ending at x=160. A -20px gap would fill the row. The fit uses the budget after subtracting the gap, then layout replaces the gap with that result.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: overlap fit computed against a gap-subtracted budget
- confidence: sure

## An earlier wide pane can overflow while overlap reports a fit
- where: src/layout/strip.ts:1283 (stripStrategy.layout)
- scenario: In a 200px overlap strip, use explicit widths 240 and 100 with the default peek. The second pane starts at 100 and ends at 200, but the first extends to 240. Overflow is calculated from the last pane's edge alone, so a host sizing to the reported extent loses the first pane's final 40px.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: final pane edge used as the whole row's extent
- confidence: sure

## A rejected pixel pane makes unplaced mode admit panes it must then squeeze
- where: src/layout/strip.ts:1063 (placedOf)
- scenario: In a 100px unplaced strip, give A and C preferred widths of 80px, with a 200px explicit-width pane B between them. The capacity pass ignores A and C's preferred widths because B states a size. It rejects B and admits A and C. Layout then honors preferred widths because B is gone and squeezes both to 50px. C should be withheld if A is placed at its full extent.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: capacity selection and sizing choose different hint modes
- confidence: sure

## Squeezing a turned pane shrinks its reserved rect without shrinking its drawn box
- where: src/layout/strip.ts:537 (placedRect)
- scenario: Give a pane preferred size 100 by 80 and turn 90 degrees. Put it next to a 100px pane in a 120px strip. The turned pane reserves about 53px after squeezing, but the carried 100 by 80 draw box still rotates to 80px wide and overlaps its sibling. The same mismatch occurs when a fixed size or the cross-axis clamp makes the reserved footprint smaller.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: turn draw dimensions independent of resolved footprint
- confidence: sure

## A stepped strip snaps from the pointer position even when grabbed off center
- where: src/layout/strip.ts:1004 (steppedTarget)
- scenario: With a 4px step and a seam at x=100, grab its padded hit area at x=95 and move right to x=96. The strategy treats 96 as the target seam coordinate, so in neighbor mode the seam can move 4px left on the first rightward movement. Snapping should preserve the initial grab offset.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: design
- cause: absolute pointer replaces drag travel without grab offset
- confidence: sure

## Config validation calls the strip's cross alignment option unknown
- where: src/layout/strip.ts:1092 (stripStrategy.configSpec)
- scenario: Mount the ExoticBoard story's strip with crossAlign set to center or end. Layout applies it, but config checking reports the supported key as unknown because the strip's spec omits it.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: crossAlign missing from configSpec
- confidence: sure

## Redistribute resizing jumps when a scroll pane is wider than the viewport
- where: src/layout/strip.ts:1391 (stripStrategy.dispatchAffordance)
- scenario: A 200px scroll strip has explicit widths 300px and 100px. Move the first seam left by 1px. The viewport-based ceiling clamps the first pane directly to 200px, moving the seam by 100px. The displayed 300px starting point should allow the pane to shrink by the requested increment.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: viewport ceiling applied to an already overflowing pane
- confidence: sure

## A collapsed child's slot shifts past surviving siblings when extent capacity skips a pane
- where: src/layout/strip.ts:1261 (stripStrategy.layout)
- scenario: For a 100px unplaced strip, order fixed-width panes A=40, B=80, then a zero-extent collapsed group, then C=40 and D=20. B is withheld and A, C and D fit. The collapsed group is placed at D's start, after C, because its saved slot still counts B. It should sit before C, the first surviving pane after it.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: collapse slot indexed before extent filtering
- confidence: sure

## Tilt and swell discard the orientation and collapse state of placed children
- where: src/layout/warp.ts:255 (tilt.apply)
- scenario: Wrap a strip holding a 90-degree card and an empty policy-collapsed group in tilt, or apply an active swell. Both passes construct fresh geometry-only placement rects. The host loses the card's turn and the group's collapsed marker even though the base layout reserved both footprints.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: deformation reconstructs placed rects without their placement metadata
- confidence: sure

## A warped preview sends its cursor to the base strategy in outer coordinates
- where: src/layout/warp.ts:608 (warp.compose)
- scenario: Wrap a cursor-driven placement strategy in tilt. Preview a drop midway down the visible container. The base receives the visible cursor as preview.cursor and uses it as the table-space location, which tilt then projects again. The preview appears away from the requested drop position. This also affects the forwarded getDropPreview path.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: hover pointer inverted while preview cursor passes through untouched
- confidence: sure

## Warping a floating strategy makes torn tabs land away from the drop point
- where: src/layout/warp.ts:634 (warp)
- scenario: Use warp(desktopStrategy(), [tilt({ tilt: 1 })]) as the floating ancestor of a stack with tear set to float. Drop a tab on that desktop. The desktop's float hook stores the visible drop point as placement x/y, and tilt then deforms the window from that position. Its displayed corner misses the drop point.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/dnd/DragEngine.ts
- size: design
- cause: float hook forwarded without coordinate conversion
- confidence: sure

## A tilted horizontal seam drifts from its grab point while being dragged
- where: src/layout/warp.ts:251 (tilt.apply)
- scenario: Tilt a full-height horizontal strip with tilt 1 and drag a vertical seam halfway down its visible height. The strip's pane and seam rects both use the scale at their bottom edge, which is 1. Gesture inversion instead uses the stronger perspective at the pointer's height, so a 10px horizontal pointer move adds more than 10px to the pane and the displayed seam outruns the cursor.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: rect rendering and point inversion use different depths
- confidence: sure

## Tilt produces huge rectangles in a scrolling row past the projection singularity
- where: src/layout/warp.ts:190 (scaleAt)
- scenario: Tilt a vertical scroll strip with a 300px viewport and two 300px panes using tilt 2. The second pane ends at y=600, beyond the projection singularity at 450. Its scale becomes one million, so it renders hundreds of millions of pixels tall and contributes correspondingly huge overflow. The inverse still applies the unclamped projection formula, so it does not recover that pane's input coordinates.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: projection clamps at a singularity without matching inverse or bounded geometry
- confidence: sure

## A warped sticky seam separates from its sticky pane after scrolling
- where: src/layout/warp.ts:122 (mapResult)
- scenario: Tilt a vertical scroll strip whose first 50px pane is sticky in a 200px viewport. The pane shrinks under tilt but the pane's sticky inset and its seam's sticky inset remain 0px and 48px. Once the two stick, the seam lies below the shrunken pane instead of on its trailing edge.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: placement and seam geometry deform while sticky insets remain in base coordinates
- confidence: sure

## Tilted drag inversion drops a delta component created by the inverse
- where: src/layout/warp.ts:511 (invertEvent)
- scenario: A headless host sends a pointer drag with just dy on a tilted desktop window away from the vanishing x coordinate. Inverting the previous and current points yields both horizontal and vertical travel. The wrapper discards the horizontal component because the input omitted dx. Supplying an explicit dx of zero with the same pointer movement does forward that horizontal travel.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: inverse components gated by original payload keys
- confidence: sure

## A nonzero swell pulls pane edges away from their seam
- where: src/layout/warp.ts:373 (swell.apply)
- scenario: In a strip of two adjoining 100px panes, center the pointer exactly on their seam and use reach 100 and gain 2. The pane centers move to 87.5px either side of the seam and each pane grows to 150px. Their edges now stop 12.5px from the seam on each side, leaving the resize handle in a 25px gap even though the original panes touch.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: independently scaling each rect at its center breaks shared edges
- confidence: sure

## The turn predicate documents a half turn as returning false
- where: src/layout/turn.ts:24 (turns)
- scenario: A layout maintainer uses the helper's contract to decide whether a 180-degree child receives turn metadata. The comment says no metadata is needed at 180 degrees, but the function returns true and strip attaches it. The existing half-turn test confirms that keeping the orientation is intentional.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: comment conflates unchanged footprint with unchanged orientation
- confidence: sure

## Files read

src/layout/strip.ts
src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 20 findings, files read: 4 -->
