## Tilted grid hit-testing builds every empty cell for each miss
- where: src/layout/warp/compose.ts:518 (gridCellPoint)
- scenario: Drag through empty space on a tilted scrollable board configured with 100 columns, 1,000 rows, fixed-size cells and fill false to retain the empty rows. Each miss constructs and projects 100,000 rectangles before resolving the hovered cell. An ordinary sparse board can stall the drag even though there are only a few real placements and the base grid can locate a track independently on each axis.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Cartesian expansion of sparse grid geometry
- confidence: sure

## A viewport-only pass can replace content overflow without moving any rectangles
- where: src/layout/warp/compose.ts:271 (compose)
- scenario: Wrap a scrolling strip in a presentation pass declared with moves false and affectsOverflow false. Have the pass return a new overflow for its presentation layer while preserving the input rectangles. The early return publishes that overflow and changes the scrollable extent. The pass contract says a viewport-only transform leaves content extent alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow filtering gated on rectangle movement
- confidence: sure

## A drop on a visible tilted pane can select the next row
- where: src/layout/warp/compose.ts:596 (pointOnCell)
- scenario: In a 300×300 tilted grid with one column, two retained rows, fill false, padding 100, fixed 100×100 cells, gap -20, and scroll overflow, put a pane in row 0 and leave row 1 vacant. With tilt 1 and the default horizon, the point (150, 160) lies inside the drawn pane and above where row 1 would draw. The pane-frame inverse maps it to about y=188.3. Row 1 starts at y=180 in flat space, so the grid's later-track precedence selects row 1 when dragging the pane over itself.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: visible pane hit loses track identity on inversion
- confidence: sure

## Warp drops floating hooks implemented as prototype methods
- where: src/layout/warp/compose.ts:470 (warp)
- scenario: A custom floating strategy implements FloatHook as a class with an instance keys field and prototype place, floats and release methods. Docking a child out of the original strategy runs release and removes the child's remembered coordinates. Docking it out after wrapping the strategy in warp drops the optional release method during the spread, so its state retains the departed child. The same spread loses floats, so a mixed tiled and floating strategy can also treat a tiled child as floating on departure.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: object spread drops prototype hooks
- confidence: sure

## A drag with only a raw pointer skips coordinate inversion
- where: src/layout/warp/invert.ts:195 (invertEvent)
- scenario: A headless adapter dispatches a drag for a custom strategy that reads only payload.rawPoint because it tracks the cursor independently of the handle. For a pass that translates everything 20px right, a raw x of 120 reaches the strategy as 120 instead of 100. Supplying the optional payload.point as well makes the same raw coordinate get inverted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw pointer inversion gated on adjusted pointer
- confidence: sure

## Files read

src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts
<!-- done: 5 findings, files read: 3 -->
