## Adding a nested channel changes the position of its enclosing rectangle
- where: src/layout/warp/map-result.ts:230 (mapResult)
- scenario: A custom strategy publishes a freestanding frame rectangle for a placed child, then adds a badge rectangle with `enclosing: 'frameX'`. With a 400px-tall viewport, tilt 1, a pane whose bottom is at 200px, and a frame whose bottom is at 100px, the frame alone projects at its own scale of 4/7. Adding the badge makes the frame project at the pane's scale of 2/3. The badge should follow the frame, and the frame should keep its own projection unless it declares `enclosing: { pane: true }`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reverse enclosure references imply pane attachment
- confidence: sure

## A padded grab jumps to the edge of a swelled pane
- where: src/layout/warp/swell.ts:223 (swell translation inverse)
- scenario: Enable desktop title dragging with horizontal swell and render the affordances with the default 4px hit padding. Press 3px outside the drawn left edge of an interior window's title handle and drag vertically. The React handle records a negative x grab ratio, but the inverse solves for the pane edge at the pointer's x. The first move displaces the window sideways even though the pointer's x stayed fixed. The same clamp in `swelledOrigin` loses the grab offset on a floating fill drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grab ratio clamped to the pane interior
- confidence: sure

## A nested warp measures bury travel at the pane's starting depth
- where: src/layout/warp/map-result.ts:63 (mapBuryTravel)
- scenario: Compose `warp(warp(stripStrategy, [bow(0.35)]), [tilt({ tilt: 1, vanishX: 400 })])` in a 400×400 viewport. Use a start-aligned neighbor strip with no gap, hide overshoot, a 100px-wide square first pane, and a 250px-wide second pane with a 50px minimum. The divider travels about 91px before the second pane hits its minimum, but the outer warp reports about 114px because it projects a 200px move through the first pane's starting frame. Putting the same passes in a single warp projects the resized pane and reports the actual travel. In the nested version, a pointer move that crosses the limit counts up to 23px less overshoot toward hiding the second pane.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: design
- cause: bury endpoint replay only recognizes a directly wrapped strip
- confidence: sure

## A horizontal drag can send a tall tilted floating pane to another position
- where: src/layout/warp/tilt.ts:199 (tilt floating-grab inverse)
- scenario: In a 400×400 viewport, put a 100×350 floating pane at layout y=25 with `snap: 'fill'`, `tilt: 2`, and `horizon: 0.75`. Grab the pane 10% down and move horizontally over empty space. The grab projects to screen y≈86.67, but `unproject` chooses the far extension and returns a grab y≈−766.67. The floating strategy clamps the resulting origin to y=0 and also calculates x at the wrong scale. A horizontal drag should keep the pane at y=25 and use its current projection branch.
- evidence: read
- severity: medium
- fix: src/layout/warp/invert.ts, src/layout/warp/compose.ts
- size: design
- cause: floating-grab inverse lacks the current pane depth when projection has multiple roots
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 4 findings, files read: 5 -->
