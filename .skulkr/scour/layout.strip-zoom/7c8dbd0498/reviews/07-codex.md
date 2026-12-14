## Swell leaves turned panes at their pre-swell drawing size
- where: src/layout/warp.ts:461 (swell.apply)
- scenario: Lay out a horizontal strip with a turned card and hover its center under swell with gain 0.5. The reserved rectangle shrinks on both axes, but its turn metadata still specifies the original drawing dimensions. A card whose rotated bounds matched its original placement now draws outside the reduced footprint and can overlap the next card.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: deformation updates placement geometry but leaves the drawing box stale
- confidence: sure

## Tilt accepts drops in the visible gap between adjacent grid rows
- where: src/layout/warp.ts:827 (pointOnCell)
- scenario: Use a 200 × 200 one-column, two-row grid with tilt 1 and drag the second child over its own column. The first drawn row ends at about y=83.3 and the second starts at y=100. At x=100, y=90 neither displayed row is hit, but the fallback point inverse maps y=90 to about y=108.3, and grid cellAt accepts the source's row. The visible gap should not target that row.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: rect hit testing falls back to the continuous inverse even in gaps introduced by the transform
- confidence: sure

## A tab torn into a tilted desktop lands offset from the drop pointer
- where: src/layout/warp.ts:797 (warp.float.place)
- scenario: Tear a tab into a desktop wrapped in tilt 1, with a 200 × 200 viewport and a sufficiently small tab that desktop clamping does not intervene. The tear contract places its top-left under the cursor. For a 40 px tall tab dropped at (50,60), the inverse uses depth at the top-left, but tilt draws the whole window using depth at its bottom edge, putting its top-left at about (43,61) instead.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: floating placement uses a point inverse for a rectangle-dependent transform
- confidence: sure

## Tilt detaches resize handles from the pane edges they control
- where: src/layout/warp.ts:144 (mapResult)
- scenario: Put a 40 × 80 aspect-shaped pane first in a 200 × 200 horizontal strip with crossAlign 'start' and tilt 1. The pane's right edge moves from x=40 to x=62.5, but the full-height seam stays centered at x=40 since its bottom is at the near edge. The draggable seam should stay on the drawn pane edge. The same independent projection displaces a tilted desktop's title-bar and edge controls because their bottoms can sit at a different depth from the window bottom.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: attached controls use their own perspective depth instead of their pane's depth
- confidence: sure

## Files read

`src/layout/strip.ts` is absent from both the working tree and frozen commit `f3ca269c58cc15621038c8d5c6a384ca889569a3`. Strip modules were consulted as call-site context.

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 4 findings, files read: 3 -->
