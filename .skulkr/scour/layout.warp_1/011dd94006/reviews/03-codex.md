## A tilted paged grid rejects empty cells alongside a visible row
- where: src/layout/warp/compose.ts:509 (gridRowPoint)
- scenario: Wrap an assigned page strategy over a four-column grid with 100px cells in a 400px square, no page bar, and one pane in the first cell. Apply tilt 1 and drop at (175, 45), in the empty second cell of the drawn first row. The direct warped grid resolves {col: 1, row: 0}, but the pager's forwarding hook fails the function-identity check, so the generic inverse gives a negative table y and the same drop is refused.
- evidence: read
- severity: medium
- fix: src/layout/page/strategy.ts
- size: design
- cause: row-frame inversion requires the bare grid hook
- confidence: sure

## Floating placement ignores an active swell
- where: src/layout/warp/compose.ts:487 (warp float.place)
- scenario: Call floatNode into a mounted warped desktop with pointer tracking and active swell, while the pointer remains over the destination. With a horizontal swell of gain 2, reach 100, and lift 40, put a 100px-wide pane's corner at the pointer. The first draw lifts the new pane by 20px because its center is 50px from the pointer. Placement ran the inverse without a pointer, so it stored the requested screen y as a table y and the corner misses the requested point.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear/float.ts
- size: design
- cause: float hook drops the destination hover context
- confidence: sure

## The visibility query gives the base strategy a different pointer from layout
- where: src/layout/warp/compose.ts:473 (warp shownChildren)
- scenario: A custom strategy shows and reports the left or right pane according to whether pointer.x is before 100 in table space. In a 400px square under tilt 1, a hover at (120, 100) reaches layout at x = 60, selecting the left pane. shownChildren gets x = 120 and reports the right pane as focusable instead.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: function
- cause: visibility bypasses pointer inversion
- confidence: sure

## A basic bow can throw when laying out a large collection
- where: src/layout/warp/bow.ts:40 (bow apply)
- scenario: A headless host lays out a large imported collection, for example 200,000 images in an unpaged grid, then applies bow(0.4). Spreading the centers as arguments to Math.min and Math.max exceeds ordinary JavaScript engine argument limits. The pass should compute the extrema across the map and return the angles.
- evidence: read
- severity: low
- fix: src/layout/warp/bow.ts
- size: function
- cause: per-pane values expanded into function arguments
- confidence: sure

## Desktop edge resizing mixes two swell fields for a single grip
- where: src/layout/warp/invert.ts:228 (invertEvent)
- scenario: Resize a desktop window whose east edge is at table x = 100 with horizontal swell gain 2 and reach 100. Grab the edge itself and move to x = 120 while pointer-driven layout follows the drag. In the new layout the edge is drawn at x = 82. Warp takes the grip from this new rect but inverts it with the old field centered at x = 100, recovering about 90.8 instead of 100. This becomes an erroneous edgeGrabOffset and the desktop sets the right edge to about 129.2 when it should land at 120.
- evidence: read
- severity: medium
- fix: src/layout/warp/invert.ts
- size: function
- cause: current drawn grip inverted with the previous hover field
- confidence: sure

## Tilted empty-cell hit testing gives an overlapping row's top edge to the earlier row
- where: src/layout/warp/compose.ts:540 (gridRowPoint)
- scenario: Use a 400px square grid with four 100px columns, two 100px rows, a gap of -80px, and a pane in the first cell. At tilt 1 the first row is drawn at y ≈ 42.86–100 and the second starts at y ≈ 52.94. At (160, 53.5), outside the pane, the row scan takes the first match and returns a table y of 18.625, before the second row's start at 20. The overlapping second row should win, as later tracks do in the flat grid.
- evidence: read
- severity: low
- fix: src/layout/warp/compose.ts
- size: function
- cause: first matching row wins in the drawn-frame scan
- confidence: sure

## Files read

src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts

<!-- done: 6 findings, files read: 3 -->
