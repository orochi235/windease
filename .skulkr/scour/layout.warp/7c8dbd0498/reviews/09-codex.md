## Swell resizes the reserved box but leaves the turned child at its old drawing size
- where: src/layout/warp.ts:461 (swell.apply)
- scenario: Wrap a strip containing a quarter-turned pane with swell and place the hover pointer over that pane with gain 2. The reserved rect grows on both axes, but the binding still draws the pane using the original turn.w and turn.h. The pane should magnify with the footprint under the pointer.
- evidence: read
- severity: medium
- size: function
- cause: unchanged turn drawing dimensions
- confidence: sure

## Swell can map a drop on a magnified grid cell to the row above it
- where: src/layout/warp.ts:801 (pointOnCell)
- scenario: Wrap a one-column grid with two 100px rows in swell({ gain: 2 }). Put the source in the second row using placement.cell and leave the first row empty. With the pointer on the column centerline at y=80, the source draws from y=50 to y=250. Asking cellAt for that source at the pointer returns the empty first row because swell.invert leaves y=80 unchanged. The pointer is over the source in the second row.
- evidence: read
- severity: medium
- size: function
- cause: point inverse ignores the drawn cross-axis scale
- confidence: sure

## An inactive swell turns a clipped desktop into a scrolling layout
- where: src/layout/warp.ts:750 (compose)
- scenario: Wrap desktopStrategy in swell and use overflowMode: 'clip'. A window extending 40px past the right edge leaves overflow absent in the flat desktop. Even without a hover pointer, when swell returns the original result, warp reports 40px of overflow and the host can make the clipped portion scrollable. The no-pointer pass should preserve the desktop's clipping behavior.
- evidence: read
- severity: medium
- size: function
- cause: recomputing overflow after an identity pass
- confidence: sure

## Tilt leaves a frozen grid track's resize seam at its flat-layout inset
- where: src/layout/warp.ts:148 (mapResult)
- scenario: Wrap a scrolling grid with 100px row tracks in tilt({ tilt: 1 }). Use a 200px-high viewport and mark the first row sticky on y. Its drawn height is about 67px and it sticks at inset 0. The row track seam has no childId, so warp keeps its original sticky inset of 98px. Once the first row sticks, the handle floats roughly 33px below its edge. The seam should stay with the edge of the frozen row.
- evidence: read
- severity: medium
- fix: src/layout/grid/sticky.ts, src/layout/grid/seams.ts
- size: design
- cause: sticky seam remapping requires a child id
- confidence: sure

## Tilt draws a strip seam away from the edge it resizes
- where: src/layout/warp.ts:309 (tilt.apply)
- scenario: Use a 400×200 horizontal strip with two 100px-wide square panes, crossAlign: 'start', and tilt 1. The first pane ends at table x=100 and y=100, so its right edge draws at about x=133. The resize seam spans the entire 200px cross axis in table space, and tilt uses its bottom edge at y=200, leaving its center at x=100. The handle appears about 33px inside the pane instead of on its right edge.
- evidence: read
- severity: medium
- size: function
- cause: pane and seam project at different depths
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 5 findings, files read: 3 -->
