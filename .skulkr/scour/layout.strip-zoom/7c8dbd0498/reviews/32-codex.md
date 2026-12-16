## A floating window misses a different sticky fill target after scrolling
- where: src/layout/warp.ts:1555 (warp event forwarding)
- scenario: Wrap a grid-backed floating strategy with tilt and use snap: 'fill'. Scroll a sticky heading down from its original layout coordinates, then drag an unfilled floating window onto the heading where it is drawn. Warp tests the heading's unscrolled rect and sends an explicit null or the underlying tile, bypassing floating's viewport-aware hit test. The window should fill the heading under the pointer. The existing same-frame adjustment only covers a window already filled into that heading.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: fill hit testing ignores the viewport's sticky offsets
- confidence: sure

## Multiple tilt passes misplace a newly floated window
- where: src/layout/warp.ts:1452 (warp float.place)
- scenario: Float a 100px-tall desktop window near the top of a 400px board wrapped in two tilt({ tilt: 1 }) passes. The outer tilt draws a window whose height was already reduced by the inner tilt, but its inverse is given the original 100px height. The inversion therefore solves at the wrong depth, and laying the window out again puts its top-left away from the requested drop point.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: each inverse uses the base window size
- confidence: sure

## Swell can move a tilted grid divider even when the pointer stays on its center
- where: src/layout/warp.ts:256 (mapResult bandAt)
- scenario: Apply a horizontal swell after tilt to a tracked grid with a 20px gap. Pick up a column divider near the swell cursor and move vertically along its center. The divider is drawn by extrapolating the bordering pane's affine resize into the gap, but the drag inverts its x coordinate using the nonlinear swell map. The grid receives a point off the original divider center and can resize the column on a purely vertical move.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: split band mapping and resize inversion use different transforms
- confidence: likely

## Horizontal swell makes a grid row divider lag a vertical drag
- where: src/layout/warp.ts:890 (swell.invertAffordance)
- scenario: Use a grid with two 100px pixel rows, a 200px-wide divider, and horizontal swell with gain 2, no lift, and the pointer at the divider's x midpoint. Swell doubles the divider's thickness but leaves its y center unchanged as the rows resize. Moving down 20px maps to a 10px move in the original divider frame, so the row grows only 10px and the divider falls behind the pointer.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: cross-axis inversion treats thickness scaling as travel scaling
- confidence: sure

## A tilted strip divider overshoots beside a turned pane
- where: src/layout/warp.ts:1331 (correctStripResize)
- scenario: Set crossAlign: 'start' on a horizontal strip under tilt, and resize the first pane with hints.turn: 90 and preferredSize: { w: 80, h: 120 } from a fixed width below 120px. Its cross extent grows with its width, moving its near edge deeper down the board and changing the scale of its divider. Warp inverts the drag at the old scale and skips the correction because the pane has a turn without an explicit aspect. The divider can move farther than the pointer, even though the correction handles the equivalent aspect-shaped pane.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: line
- cause: perspective resize correction recognizes aspect but misses turned footprints
- confidence: sure

## Wrapping a grid in a decorative pass can disable drops into empty tilted cells
- where: src/layout/warp.ts:1464 (gridRowPoint)
- scenario: On a 400px square grid with 100px tracks, tilt 1 and the default horizon, place an item in the first column of row zero and drop into the empty second column near screen y=45. The drawn first row starts around y=43, but the global point inverse gives a negative y there. A tilt directly wrapping the grid uses the projected row frame and finds the empty cell. Adding an inner warp(gridStrategy, [bow(0)]) skips the row fallback because its cellAt function has a different identity, so the same drop is refused.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: empty-row fallback depends on direct strategy function identity
- confidence: sure

## A lifted grid cell can make Warp reject a floating drop that requires no cell
- where: src/layout/warp.ts:1588 (composed.cellAt)
- scenario: Wrap floatingStrategy(gridStrategy) with a swell that lifts grid tiles, and bring a floating source with a usable preferred size over a point that misses the drawn tile but inverts inside its old flat rect. The Warp miss guard returns undefined before calling floating's cellAt, which would return null for this source. The React drop target with required cells treats undefined as rejection and null as permission to proceed without a cell.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: function
- cause: geometric filtering masks the wrapped strategy's cell opt-out
- confidence: sure

## The second frozen column overlaps the first in lower tilted rows
- where: src/layout/warp.ts:429 (mappedSticky)
- scenario: Freeze the first two 100px columns on x across two 100px rows of a 400px-tall grid with tilt 1 and no gap. Once scrolled far enough to hold both columns, the second column's inset uses the first row's projected width of about 57px in every row. The first column is about 67px wide in row two, so about 10px of its visible area is covered by the next column there. Each row's frozen columns should stack without covering one another.
- evidence: read
- severity: medium
- fix: src/layout/warp.ts
- size: design
- cause: one projected width shared by all cells at the same sticky inset
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 8 findings, files read: 3 -->
