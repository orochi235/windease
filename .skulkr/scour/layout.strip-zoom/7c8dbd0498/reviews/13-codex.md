## A tilted grid's column resize handle misses the visible column boundary
- where: src/layout/warp.ts:167 (mapResult)
- scenario: Wrap a two-column, two-row grid with resizable column tracks in tilt({ tilt: 1 }). The column handle spans both rows and has no childId, so it uses the near edge of the entire grid for its projection and stays at the flat seam x. In the upper row, the cells use their own smaller near-edge scale, so their boundary shifts toward the vanishing point. With unequal column widths and a centered vanishing point, dragging the visible upper boundary misses the handle.
- evidence: read
- severity: medium
- size: design
- cause: full-height seam projected as a single rectangle independently of its rows
- confidence: sure

## Swell can lift the hovered child completely away from the pointer
- where: src/layout/warp.ts:480 (swell)
- scenario: Use the README's hand options (gain 1.18 and lift 26) on an 80px-tall strip and hover at the horizontal center of a pane, one pixel above its bottom. At full focus the pane grows 7.2px downward from its original center before shifting up 26px, so its displayed bottom ends 18.8px above the original bottom. The pointer is now outside the displayed pane despite the README's guarantee that the hovered child stays under it.
- evidence: read
- severity: medium
- fix: README.md
- size: line
- cause: the fixed-point property applies only along the main axis
- confidence: sure

## A warped sticky grid seam stays at its old inset when the frozen track grows
- where: src/layout/warp.ts:173 (mapResult)
- scenario: Wrap a scrollable grid with a 100px sticky first column and a resizable first track in swell({ gain: 2, reach: 100 }). With the layout pointer centered on that column at x=50, swell gives the cell a 175px width. After horizontal scrolling pins the column, the track handle still pins near x=98, its original inset, inside the frozen column instead of following its resized edge near x=175.
- evidence: read
- severity: medium
- fix: src/layout/grid/sticky.ts
- size: design
- cause: sticky track seams have no childId and bypass the inset remapping
- confidence: sure

## A tab torn into a tilted desktop lands away from the requested corner
- where: src/layout/warp.ts:834 (warp)
- scenario: Tear a 100px-high tab into a 400×400 desktop wrapped in tilt({ tilt: 1 }) at (100, 100). The float hook uses the point inverse and stores (25, 100). The desktop draws that window using the scale at its bottom (y=200), which puts its visible top-left at approximately (83, 100). The top-left should be at the drop point, as specified by the float hook contract.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: point inverse uses the requested corner's depth while rectangle projection uses the window's bottom edge
- confidence: sure

## Warp moves a right-pinned seam from the pane's left edge to the viewport edge
- where: src/layout/warp.ts:181 (mapResult)
- scenario: Use desktopStrategy(stripStrategy) with iconFrom: 'top-right' and two icon panes, the first sticky in a horizontal scrolling strip. Before warp, a 100px sticky pane and its 4px seam have trailing insets of 0px and 98px. Add a lift-only swell and supply a hover pointer. The x geometry is unchanged, yet warp recomputes the seam's trailing inset as -2px using its offset from the pane's left edge. When stuck, the seam appears at the right viewport edge, about 100px from the boundary it resizes.
- evidence: read
- severity: medium
- size: line
- cause: inset remapping always measures from the leading edge
- confidence: sure

## A spanning frozen cell pushes the next frozen column too far after swell
- where: src/layout/warp.ts:212 (mappedSticky)
- scenario: In a scrolling grid with 100px columns and no gap, make the heading in the first row span the first two columns, and put separate x-sticky cells in those columns in the second row. With horizontal swell at x=100, gain 2 and reach 100, each of the first two columns grows by 50px, and the spanning heading grows by 100px. Once scrolled far enough to pin both columns, the second column sticks at x=200 because warp uses the spanning heading's 100px growth to advance its inset. It should stick at x=150, flush with the first column.
- evidence: read
- severity: medium
- size: design
- cause: maximum cell growth at an inset includes the growth of tracks beyond the next inset
- confidence: sure

<!-- src/layout/strip.ts is absent at 088f76e6989076b6db8f9b9e749fa9f8e6fad05e. Commit b38afe2 split it into src/layout/strip/. -->

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 6 findings, files read: 3 -->
