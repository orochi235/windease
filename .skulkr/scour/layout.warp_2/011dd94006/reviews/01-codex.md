## A channel rectangle starts moving with its pane when another channel references it
- where: src/layout/warp/map-result.ts:230 (mapResult)
- scenario: A custom strategy emits a free-standing frame rectangle on a placed child's channels and independently projects it with tilt. Add a badge with `enclosing: 'frameX'` and the frame itself now projects at the child's depth, even though the frame never opted into `enclosing: { pane: true }`. With a pane at the viewport's near edge and a frame halfway up, adding the badge can make the frame stop shrinking entirely.
- evidence: read
- severity: medium
- size: function
- cause: referenced channel keys are conflated with pane attachment
- confidence: sure

## Adding tilt makes a swelled grid divider overshoot the pointer
- where: src/layout/warp/swell.ts:287 (invertAffordance)
- scenario: Use two 100px columns and one 100px row in a 400×100 viewport, with resizable pixel tracks, no gap, and passes `[tilt({ tilt: 1 }), swell({ gain: 2, reach: 100 })]`. The panes touch the near edge so tilt leaves the rectangles unchanged, but tilt splits the divider into a row handle. Drag its center to x=150 with the swell pointer at x=150. The current drawn divider is at x=62.5 and its pane's width scales by 1.125. The split-handle branch extrapolates the flat target to about x=177.8. The required flat divider is x=150, the fixed point of the swell.
- evidence: read
- severity: medium
- size: function
- cause: split-seam flag substitutes local affine extrapolation for the main-axis inverse
- confidence: sure

## Independent pane-attached channel rectangles can capture each other's unplaced channels
- where: src/layout/warp/map-result.ts:243 (mapResult)
- scenario: A custom strategy emits two different pane-attached rectangle groups, such as a shared tab band and a pane's own overlay, with distinct channel keys. Give a placed pane's overlay the same flat bounds as another placed pane's shared band, and give an unplaced tab the shared band's channels. If the overlay's pane is visited last and the two panes tilt at different depths, the hidden tab's band uses the overlay pane's frame and separates from the visible tab.
- evidence: read
- severity: low
- size: line
- cause: channel owner lookup keys omit the rectangle group's identity
- confidence: sure

## Swell drops the grab offset when a floating window is grabbed through hit padding
- where: src/layout/warp/swell.ts:102 (swelledOrigin)
- scenario: With `warp(floatingStrategy(gridStrategy), [swell({ gain: 2 })])` and `snap: 'fill'`, grab the floating window a few pixels left of its drawn edge through the React drag handle's default hit padding. The renderer records a negative horizontal `grabRatio`. Drag into empty space, away from the container's clamp boundaries. The float inverse solves for ratio zero, while the floating strategy subtracts the original negative ratio from the returned point. Those operations put the window's left edge exactly under the pointer, losing the original gap and making the window jump sideways.
- evidence: read
- severity: low
- size: function
- cause: main-axis inverse clamps the grab fraction inside the pane
- confidence: sure

## A swelled grid row divider lags the pointer in an empty column
- where: src/layout/warp/swell.ts:297 (invertAffordance)
- scenario: In a 400×400 viewport, lay out a grid with two explicit 100px columns and two resizable 100px pixel rows, with cells in both rows of the first column only. Apply horizontal swell at gain 2, centered in the empty second column. The empty column still has a split handle for the row divider. With a stationary swell field and no lift, the handle is mapped by its own rectangle because no neighbor overlaps the band in that column. Its center therefore moves one screen pixel per flat pixel vertically. The inverse treats it as pane-owned because the grid-neighbor symbol is present, so a 30px vertical drag requests only 20px of divider movement.
- evidence: read
- severity: medium
- fix: src/layout/warp/map-result.ts, src/layout/warp/swell.ts
- size: function
- cause: cross-axis inverse assumes pane ownership from seam metadata alone
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 5 findings, files read: 5 -->
