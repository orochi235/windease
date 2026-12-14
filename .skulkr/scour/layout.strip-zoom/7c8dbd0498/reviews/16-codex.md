## Tearing a tab into a tilted desktop offsets the dropped window from the cursor
- where: src/layout/warp.ts:949 (warp float.place)
- scenario: Tear a tab sized 100 × 100 into a 400 × 400 unclamped desktop wrapped in tilt with strength 1 and the default horizon. At cursor (100, 150), the wrapper unprojects the cursor as a point at the window's top edge and stores approximately (44.4, 177.8). Tilt draws the window using the scale at its bottom edge, so its rendered top-left is approximately (80.9, 159.6). The torn window should appear with its top-left at the drop point.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: point inverse used for a size-dependent rectangle projection
- confidence: sure

## Nesting swell inside tilt changes the reported scroll extent
- where: src/layout/warp.ts:900 (warp compose)
- scenario: Lay out two 200 × 100 grid cells in one column in a 200 × 400 container. Use a vertical swell with reach 20 and lift 30, and a tilt of 1. At pointer (100, 150), warp(grid, [swellPass, tiltPass]) reports 30 px of left overflow because the content calculation excludes tilt and lifts the second cell sideways. The equivalent warp(warp(grid, [swellPass]), [tiltPass]) reports no overflow. The inner warp calculates its content extent with the unprojected pointer at y≈178, outside the second cell's swell radius, and the outer warp reuses that result.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inherited content geometry retains the viewport-space pointer conversion
- confidence: sure

## A swelled grid divider falls behind large pointer movements
- where: src/layout/warp.ts:606 (swell.invertAffordance)
- scenario: Use a resizable grid with two 100 px pixel columns in a 400 px viewport, and keep the layout pointer at x=100 with swell gain 2 and reach 100. Drag the divider from screen x=100 to x=250 in one pointer event. The actual swell map puts flat x=200 at screen x=250. The affordance inverse extrapolates the scale of the four-pixel divider and sends flat x≈175 to the grid, so the new divider draws at about x=222 and trails the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a local affine inverse extrapolates along the nonlinear swell axis
- confidence: sure

## Swell counts an overlapping sticky span twice when placing later frozen columns
- where: src/layout/warp.ts:252 (mappedSticky)
- scenario: Freeze a cell spanning columns 0 and 1 in the first row, a cell beginning in column 1 in another row, and a cell beginning in column 2. With 100 px columns and horizontal swell at gain 2, all three sticky starts are present. The group at column 0 uses the full 200 px spanning cell for its size change because it has no one-column cell. The group at column 1 then adds that column's growth again. When scrolled, the third sticky cell leaves a gap after the two-column cell instead of meeting its edge.
- evidence: read
- severity: medium
- fix: src/layout/grid/sticky.ts, src/layout-types.ts
- size: design
- cause: sticky track sizes inferred from overlapping cell extents
- confidence: sure

## Swell shifts a grid resize handle away from the divider it controls
- where: src/layout/warp.ts:177 (mapResult)
- scenario: Swell a grid with two adjacent 100 × 100 cells and a resizable column divider at x=100. Set the pointer to x=100, reach to 100, lift to 40 and leave gain at 1. Both cells lift 20 px because their centers are 50 px from the pointer, so their common edge runs from y=-20 to y=80. The childless column affordance lifts 40 px because its own center sits under the pointer. Its rect runs from y=-40 to y=60 and leaves the bottom of the visible divider without a resize handle.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts
- size: design
- cause: childless divider deformed independently of the adjacent cells
- confidence: sure

## A vertical title-bar drag makes a tilted desktop window slide sideways
- where: src/layout/warp.ts:450 (tilt.invertAffordance)
- scenario: Enable title-bar dragging on a tilted 400 × 400 desktop with strength 1. Start a vertical drag on a 100 × 100 window at layout position (0, 100), with the grab near the center of its title bar. The old frame gives the base desktop dx=0 and converts a 40 px pointer movement to 60 layout pixels of dy. Drawing at the resulting depth expands the pane away from the vanishing point and shifts the grabbed point sideways by about 11 px even though the pointer never moved sideways.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag inverse holds the old depth scale fixed
- confidence: sure

<!-- src/layout/strip.ts is absent from the frozen commit. -->

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 6 findings, files read: 3 -->
