## Strip flags its supported crossAlign option as unknown
- where: src/layout/strip.ts:1092 (stripStrategy.configSpec)
- scenario: Set crossAlign to 'center' for a pane with hints.aspect. Layout uses it, but checkStrategyConfig reports an unknown key and cannot validate the supported values.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing config spec entry
- confidence: sure

## A turned pane can draw over an adjacent pane
- where: src/layout/strip.ts:537 (placedRect)
- scenario: Put two 100×50 preferred-size panes turned 90° into a 75px horizontal squeeze strip. Each rotated pane draws 50px wide, but layout allots 37.5px per pane and places the second 37.5px after the first. The drawn boxes overlap by 12.5px even though layout reserves room for a turn so siblings flow around it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: draw dimensions ignore the resolved footprint
- confidence: sure

## Seam resize discards the other axis of a scalar share
- where: src/layout/strip.ts:222 (withShare)
- scenario: Start with two panes whose placement.share is 0.5. Drag a horizontal neighbor seam and then switch the strip to vertical. The drag converts each scalar to an object containing only w, so the original 0.5 share on h disappears. A bare share applies to either axis and resizing w should preserve h.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scalar share treated as an empty object during an axis write
- confidence: sure

## Step remainder can grow a pane past its maximum
- where: src/layout/strip.ts:270 (stepped)
- scenario: In a 95px fill strip with two auto panes capped at 48px and step 20, layout resolves 47.5/47.5, rounds down to 40/40, and applies all 15px to the second. It renders 55px despite its 48px cap and a feasible 95px allocation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: remainder assigned without checking the recipient's bounds
- confidence: sure

## Overlap leaves an unused strip equal to the configured gaps
- where: src/layout/strip.ts:933 (overlapSpacing)
- scenario: Two 100px panes in a 150px strip with gap 20 and overflowMode 'overlap' can fit by overlapping 50px. The code computes 70px of overlap against the gap-reduced budget and then replaces the gaps entirely. The second pane ends at 130px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlap replaces gaps after subtracting them from its target extent
- confidence: sure

## The first oversized pane can overflow in clamp mode
- where: src/layout/strip.ts:410 (resolveRow)
- scenario: In an 80px strip with overflowMode 'unplaced' and the default oversize 'clamp', give the first pane preferredSize.w 150 and minSize.w 100. Admission keeps the first pane, then the size solver holds its floor at 100 and reports 20px overflow, although the first pane is supposed to be clamped to the available 80px in this mode.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first-item clamp runs through the ordinary floor-preserving solver
- confidence: sure

## Neighbor resize throws after writing both panes when an extra pane is resize-locked
- where: src/layout/strip.ts:1346 (stripStrategy.dispatchAffordance)
- scenario: In a 500px neighbor strip with three panes each asking for 100px via preferredSize, lock resize on the third. Drag the first seam right by 20px. Its affects list names only the first two panes, so the host allows the gesture. Storing their sizes would make the third fill 300px, so pinRest adds a write for the third. The store throws LockedError on that write after storing 120px and 80px on the first two. The drag fails and the third can render at 300px instead of staying at 100px.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: write set extends beyond the lock check
- confidence: sure

## Scroll-strip resize bounds can exclude the displayed size
- where: src/layout/strip.ts:322 (rawBoundsFor)
- scenario: In a 200px scroll strip with two 300px panes, the first seam reports valueNow 300 and valueMax 200. A small left drag writes 200 immediately, so the pane jumps by 100px under a 1px pointer move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize ceiling assumes the strip fits the viewport
- confidence: sure

## An empty narrow strip can put every reveal handle outside its viewport
- where: src/layout/strip.ts:625 (revealHandles)
- scenario: Hide three panes in a strip configured with neighbor resize and overshoot 'hide', then narrow its viewport to 10px with no padding. With no visible panes, end is zero and the three 4px handles do not fit to its right. The fallback puts every handle to the left of zero, so the clipped strip offers no way to drag any pane open.
- evidence: read
- severity: low
- fix:
- size: function
- cause: end-slot fallback assumes room before the row end
- confidence: sure

## Warp erases turned and collapsed placement metadata
- where: src/layout/warp.ts:132 (mapResult)
- scenario: Wrap a strip containing a card with preferredSize and hints.turn of 90° in tilt, or in swell with active pointer magnification. Both mapping callbacks construct geometry-only rectangles. The host loses the card's turn and its draw dimensions. A collapsed strip pane likewise loses its collapsed flag when either pass is active.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry mapping replaces the complete placement rect
- confidence: sure

## Warp deforms sticky panes but leaves their sticky insets in base coordinates
- where: src/layout/warp.ts:137 (mapResult)
- scenario: In a horizontal scroll strip with two leading sticky panes 100px wide, apply swell with gain 2, reach 100 and the cursor at the first pane's center. The first pane becomes 200px wide and the second keeps its old 100px sticky inset. After scrolling enough to stick both, the second starts 100px into the first and their seams no longer track the transformed edges.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: sticky geometry bypasses the deformation
- confidence: sure

## Swell changes resize deltas even when pointer-driven layout is disabled
- where: src/layout/warp.ts:500 (invertEvent)
- scenario: Register warp(stripStrategy, [swell({ gain: 2 })]) on a Container without the optional pointer binding. The rendered strip is flat. Drag a neighbor seam horizontally by 10px in one move. The inverse invents a swell field around the event point and hands the strip roughly 5px of delta, so the flat seam falls behind the pointer.
- evidence: read
- severity: medium
- fix: src/container-host.ts
- size: design
- cause: gesture inversion assumes a pointer field that layout may never have received
- confidence: sure

## Warp forwards the drop-preview cursor in the wrong coordinate space
- where: src/layout/warp.ts:605 (warp compose)
- scenario: Wrap a strategy that uses preview.cursor for the prospective pane position in tilt. Hover over a point near the far edge. The strategy receives the displayed cursor as a base coordinate, places the preview there, and tilt projects that point again. The preview appears displaced from the cursor while the cellAt hook, if present, uses the inverse and sees a different position. The same error reaches the inner getDropPreview through forwardPreview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compose translates pointer but forwards preview.cursor unchanged
- confidence: sure

## Tearing a tab into a warped floating container misses the drop point
- where: src/layout/warp.ts:634 (warp)
- scenario: Tear a tab into warp(floatingStrategy(), [tilt({ tilt: 1 })]) near the top left. The float hook stores the screen-relative drop point directly as its base placement, and the next layout projects the new pane toward the vanishing point. The cursor used to choose where to float the pane is never mapped back through tilt.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts, src/dnd/DragEngine.ts
- size: design
- cause: float placement is forwarded without a coordinate transform
- confidence: sure

## A normal overflowing pane can make tilt report hundreds of millions of pixels of overflow
- where: src/layout/warp.ts:189 (scaleAt)
- scenario: Apply tilt 1 to a vertical scroll strip with a 100px viewport and a 200px pane starting at y=0. The pane's near edge reaches the projection singularity at y=200. The fallback scale of one million produces a 200-million-pixel-high rect, and warp reports that geometry as scroll overflow. Ordinary scrolling content should remain drawable and navigable through the pass.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: near-edge projection extrapolates through a singularity
- confidence: sure

## Files read

src/layout/strip.ts
src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 15 findings, files read: 4 -->
