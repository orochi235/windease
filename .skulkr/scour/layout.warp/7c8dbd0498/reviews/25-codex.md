## A nested swell and tilt detach grid column handles from their row boundaries
- where: src/layout/warp.ts:212 (mapResult)
- scenario: Wrap a resizable two-by-two grid with 100px tracks in a vertical swell with reach 100 and lift 40, then wrap that strategy in tilt. Hover at y=50. The first row shifts 40px left and the second row stays put. The inner swell saves only y and h for each band, so both row handles inherit the full-height seam's 20px left shift when the outer tilt splits it. The handles should meet the two respective column boundaries, as they do when both passes are in the same warp.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts
- size: design
- cause: band metadata drops the transformed cross-axis geometry
- confidence: sure

## A strip seam dragged across the swell axis falls behind the pointer
- where: src/layout/warp.ts:789 (swell.invertAffordance)
- scenario: Use a resizable vertical strip with two 100px-high panes in a 300px-high container, and wrap it in horizontal swell with gain 2. With the pointer centered horizontally over the row, the swell doubles the seam's height while the seam center still moves one pixel per pixel of flat vertical travel. Drag the center straight down 20px. The frame inverse divides dy by two and the unstepped strip moves the seam by 10px. The center should move the full 20px.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: seam thickness used as the scale of seam motion
- confidence: sure

## A tab torn into a tilted desktop misses the drop point
- where: src/layout/warp.ts:1193 (composed.float.place)
- scenario: Tear a 100px-tall tab into a 400×400 desktop wrapped in tilt 1 with the default horizon, dropping at (100, 100). The point inverse writes flat x=25 and y=100. The resulting window projects using the depth of its bottom at y=200, so its drawn left edge is about 83px. Its top-left corner should be at the cursor.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: float placement inverts a point without knowing the window's projected frame
- confidence: sure

## A tilted frozen column's row handles stick at the wrong horizontal positions
- where: src/layout/warp.ts:250 (mapResult)
- scenario: Freeze the first column of a resizable grid with 100px tracks and tilt 1 in a 400px-tall viewport. With two full rows at y=0 and y=100, their frozen cells are about 57px and 67px wide after tilt. Scroll horizontally past the frozen column. Both split handles use the same sticky group scale, so the second handle sticks about 10px inside its own cell instead of at that row's column boundary.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: sticky handle offsets reuse one row's projected column width
- confidence: sure

## Sticky track handles lose their updated band positions before an outer tilt
- where: src/layout/warp.ts:256 (mapResult)
- scenario: Freeze a resizable grid's first column, then wrap the grid in vertical swell and wrap that strategy in tilt. Hover over the first row. The inner swell computes new y and h for the column divider's bands, but its sticky return path keeps the old bands. The outer tilt splits at the old boundaries, so the divider can stop short of the enlarged row or assign part of that row to the next handle.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: sticky affordance return drops mapped band metadata
- confidence: sure

## An outer tilt changes the scroll extent of a nested swell
- where: src/layout/warp.ts:1150 (warp)
- scenario: Use a 100px-wide first strip pane starting at x=0 in a 400×400 container, horizontal swell with gain 2 and reach 100, and tilt 1 outside the swell. For pointer (50, 100), a single warp with both passes computes overflow with the swell cursor at x=50 and reports 37.5px of left overflow. With separate nested warps, the inner swell computes overflow with the tilt-inverted cursor at x=-62.5 and reports no left overflow. Tilt is viewport-only, so nesting it should preserve the same scroll extent as the flat pass list.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: inherited content layout is cached in the viewport pointer's coordinate space
- confidence: sure

## A tilted grid adds a keyboard stop for every row segment of the same divider
- where: src/layout/warp.ts:405 (splitGridSeams)
- scenario: Tab through the affordances of a tilted grid with a resizable column and ten rows. Each of the ten row segments has its own focusable id but the same accessible name, bounds, and track action. A keyboard user has to tab through the same divider ten times instead of once.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/react/affordances.tsx
- size: design
- cause: visual segments are exposed as independent keyboard controls
- confidence: sure

## turns narrows an ordinary zero angle to undefined
- where: src/layout/turn.ts:27 (turns)
- scenario: Pass an optional angle that holds 0 to turns. In the false branch TypeScript lets a caller return the argument from a function declared to return undefined, but at runtime that function returns 0. The argument should remain typed as possibly numeric there.
- evidence: read
- severity: low
- fix: src/layout/strip/extent.ts
- size: design
- cause: type predicate excludes all numbers when it rejects only some numbers
- confidence: sure

## A floating pane snaps to a swelled tile the pointer has not reached
- where: src/layout/warp.ts:951 (invertEvent)
- scenario: Wrap floating with snap set to 'fill' over a grid in horizontal swell with reach 100, gain 1, and lift 40. Put a 200px-wide tile at flat x=0, y=100 and a 20px-wide floating pane centered at x=10. With layout pointer x=10, the tile starts at drawn y=96. Drag the floating pane by its center to (10, 80). Warp applies the floating pane's full lift in the inverse and sends y=120 as the point the floating strategy checks against the flat tile. The pane fills the tile while the pointer is still 16px above it.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout-types.ts
- size: design
- cause: window-motion inversion is reused for target hit-testing
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 9 findings, files read: 3 -->
