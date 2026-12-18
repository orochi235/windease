## Swell leaves north desktop resize corners off the pointer
- where: src/layout/warp.ts:1472 (warp)
- scenario: In a resizable desktop with horizontal swell and gain 2, drag the northwest or northeast corner horizontally toward the swell cursor with the hover held fixed. The width change shifts the pane center and increases its drawn height, moving its top edge vertically even though the pointer did not move vertically. The north corners should compensate for the changing cross-axis scale as the south corners do.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: line
- cause: pane frames recorded only for south resize edges
- confidence: sure

## Tilt uses a stale strip size to position a newly floating pane
- where: src/layout/warp.ts:1722 (warp)
- scenario: Move a strip pane with placement.size { w: 100, h: 200 } and preferredSize { w: 100, h: 100 } using floatNode into warp(floatingStrategy(), [tilt({ tilt: 1 })]). Supply a 400×400 viewport and at { x: 100, y: 100 }, with no size override. Warp inverts at height 200 because itemSize reads placement.size first, but floatingStrategy draws at height 100. With default horizon and vanishing point, the drawn x is about 116.67 instead of 100.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/floating.ts
- size: design
- cause: float origin inversion guesses the base strategy's sizing rules
- confidence: sure

## Swell with gain alone leaves grid row resize handles detached from the cells
- where: src/layout/warp.ts:888 (swell)
- scenario: Put two 100px columns and two tracked 100px rows in a grid and apply horizontal swell with gain 2, reach 100 and no lift. Hover at x=50. The first column's top cell grows from y=0–100 to y=−50–150, while the second column's top cell still ends at y=100. The row seam stays a single horizontal rectangle centered at y=100 across both columns, crossing the first cell's interior rather than tracking its drawn edge. The resize affordance needs separately projected column bands when gain changes cross-axis size.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: cross-axis grid seam splitting checks lift alone
- confidence: sure

## Tilt makes a tall desktop window jump when dragging its title
- where: src/layout/warp.ts:687 (unproject)
- scenario: In a 200px-high tilted desktop with tilt 2, clamp disabled, and a 300px-high window whose bottom is at y=190, drag its title at 20px below its top. The inversion's below offset is 280. The current flat grab y=−90 draws at about −77.27, already below the far-branch threshold of −56. The far branch maps it back to about −586.36, so a small title drag can send the window hundreds of pixels away.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: pane-grab projection can fold when the grab is far above the depth anchor
- confidence: sure

## Warped frozen grid rows stack differently in different columns
- where: src/layout/warp.ts:518 (mappedSticky)
- scenario: Freeze a 100px-tall cell in row zero, column zero and another in row one, column one with sticky: 'y', then tilt a 400px-tall grid by 1 and scroll vertically. Grid assigns the second frozen row an inset of 100px because frozen rows stack globally. Tilt shrinks the first row's cell to about 57px tall, but the second row still holds the 100px inset because its column has no previous sticky cell. The frozen row positions should account for the resized preceding frozen track even when its marked cell is in another column.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts, src/layout/grid/sticky.ts
- size: design
- cause: accumulated sticky track resize is keyed to pane cross-axis lanes
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 5 findings, files read: 3 -->
