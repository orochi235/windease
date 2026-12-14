## A tab torn into a tilted desktop lands away from the cursor
- where: src/layout/warp.ts:834 (warp, float.place)
- scenario: Tear an 80px-tall tab into a `warp(desktopStrategy(), [tilt({ tilt: 1 })])` desktop with height 200, at its horizontal center and y=80. The inverse treats y=80 as a projected point and writes a table-space top of about 95.65. Tilt projects the window’s bottom at table-space y≈175.65 and subtracts its scaled height, leaving the displayed top at about 90.70. The documented tear gesture places the window’s displayed top-left at the cursor.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts
- size: design
- cause: point inverse used for a height-dependent rectangle projection
- confidence: sure

## A lifted grid accepts a drop in the gap just above its drawn cell
- where: src/layout/warp.ts:863 (warp, pointOnCell)
- scenario: Use a one-column grid with 100px cells, and drag its own item from row 1 in a 100×200 container with `swell({ reach: 120, lift: 40 })`. With both the layout pointer and drop point at (1,65), the cell starts at y≈76.33. The drawn-rect search misses, but the fallback adds the full 40px lift at the pointer’s x, yielding y=105. Grid occupancy excludes the dragged item, so the drop reports row 1 even though the cursor is in the gap above it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the fallback point inverse can resolve to a cell that failed the drawn-frame hit test
- confidence: sure

## A tilted vertical resize seam moves farther than the pointer
- where: src/layout/warp.ts:604 (invertPoint)
- scenario: In a 200px-tall strip with `axis: 'y'`, `resizeMode: 'neighbor'` and two 100px panes with room to resize, wrap the strategy in `tilt({ tilt: 1 })`. A 10px downward pointer move becomes a 15px table-space delta through the original seam frame, whose scale is 2/3. After the upper pane grows to 115px, its projected bottom moves from y≈83.33 to y≈95.61, about 12.28px for a 10px drag. Moving the seam should keep it under the pointer.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: inversion of movement within a fixed frame is used for movement of the frame itself
- confidence: sure

## Hovering an unaffected window can turn a clipped desktop into a scroller
- where: src/layout/warp.ts:671 (withDeformedOverflow)
- scenario: Wrap a desktop configured with `overflowMode: 'clip'` in `swell({ lift: 40 })`. In a 400px-wide container, put a 100px-wide window at x=350 and move the hover pointer to x=10. The window is outside the 120px reach, so its rectangle stays unchanged. Nevertheless the wrapper now reports 50px of right overflow from the window the desktop intentionally clipped, and the scrolling host treats it as scrollable. Moving the pointer out removes that overflow again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow folding counts all existing out-of-bounds geometry as deformation
- confidence: sure

## Swell stops moving reveal handles when the last visible pane is hidden
- where: src/layout/warp.ts:466 (swell.apply)
- scenario: Wrap a neighbor-resizable strip with `overshoot: 'hide'` in `swell({ gain: 2 })`. Hide its panes through `store.hideNode`, leaving the strip’s reveal affordances. With the pointer over a reveal handle, swell returns the entire result unchanged because there are no placements. The same reveal affordance goes through swell’s rectangle map when any pane is visible. The presence of an unrelated visible pane should not decide whether the handle is deformed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: identity shortcut ignores affordance-only results
- confidence: sure

## Nesting warp wrappers changes the overflow of the same pass sequence
- where: src/layout/warp.ts:789 (warp, compose)
- scenario: Lay out a 400×50 pane at the top of a 400×200 container, with the pointer at (200,60). A single warp with `tilt({ tilt: 1 })` followed by `swell({ reach: 120, gain: 2 })` reports 60px of overflow on each horizontal side, as swell parts the flat pane and tilt is viewport-only. Wrapping the tilted strategy in a second warp for swell gives the same drawn pane, but reports no horizontal overflow. The outer warp sees only the narrowed inner viewport geometry when it computes content extent.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: viewport-only pass information is lost at the wrapper boundary
- confidence: sure

## Editing the source pass array bypasses warp’s composition checks
- where: src/layout/warp.ts:768 (warp, compose)
- scenario: Build a strategy with a mutable `Pass[]` holding `bow(0.4)`, then push a moving custom pass that has no inverse into the same array while assembling a second strategy. The first strategy now draws the new deformation, but gestures skip its missing inverse. Its cached name, config spec and content-pass list still describe the original array. Composition should either keep the first strategy’s pass list fixed or validate the updated list and refresh its derived configuration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: composition retains the caller’s array after validating and deriving metadata
- confidence: sure

The listed path `src/layout/strip.ts` is absent at the frozen commit `088f76e6989076b6db8f9b9e749fa9f8e6fad05e`. The strip implementation is under `src/layout/strip/`, which was used for call context.

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 6 findings, files read: 3 -->
