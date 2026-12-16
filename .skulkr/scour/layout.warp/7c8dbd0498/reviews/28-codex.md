## Warped fill snapping ignores the displayed positions of other sticky panes
- where: src/layout/warp.ts:1555 (warp event forwarding)
- scenario: Wrap floating with snap: 'fill' over a sticky grid in tilt, scroll until a frozen pane has moved away from its stored rectangle, and drag a free floating window over it. The scan tests the frozen pane's unscrolled rectangle. Only a pane sharing the currently filled window's frame gets an adjusted pointer. The scan sends an explicit null or a different pane ID, overriding floating's viewport-aware hit test, so the window fails to fill the pane under the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fill target override ignores mapped sticky insets and viewport
- confidence: sure

## Composed tilts use the wrong pane height when placing a torn-out tab
- where: src/layout/warp.ts:1449 (warp float.place)
- scenario: Tear a tab with a 100px tear height into a desktop wrapped in two active tilts. The first tilt shrinks that 100px height, so the second tilt projects the pane using its shorter intermediate height. The float inverse uses 100px to undo both tilts. For a drop above the near edge, the resulting top-left misses the drop point.
- evidence: read
- severity: low
- fix:
- size: design
- cause: every inverse uses the original size
- confidence: sure

## A tilted seam drifts when resizing a turned pane
- where: src/layout/warp.ts:1331 (correctStripResize)
- scenario: In a 400px square tilted horizontal strip, use crossAlign: 'start' and a pane with turn: 90, preferredSize 200 by 200, and a stored width of 100. The pane starts at 100px tall and grows taller as its seam moves right. The seam's projection changes depth, but the correction checks only hints.aspect. At tilt 1, a 20px drag from the first seam at x≈143 grows the pane to 135px and puts the seam at x≈161, short of the requested x≈163.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: depth-change detection ignores turned shapes
- confidence: sure

## Grid row seams under horizontal swell move less than the pointer
- where: src/layout/warp.ts:891 (swell invertAffordance)
- scenario: Use a grid with two resizable pixel rows and horizontal swell with gain: 2. Put the pointer at the horizontal midpoint of a row seam and drag straight down. Swell doubles the seam's thickness at peak focus while leaving its center y unchanged. The inverse falls back to scaling y by the thickness ratio because the grid seam has no childId. The grid receives half the vertical travel and the seam falls behind the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid cross-axis seam travel inherits visual thickness scaling
- confidence: sure

## A swelled seam can arm a hide or destroy before the pointer clears the threshold
- where: src/layout/warp.ts:224 (mapResult)
- scenario: Hold the horizontal swell cursor at x=200 with reach 200 and gain 3. In a neighbor-resized strip with a first pane at x=0, width 200 and floor 100, moving its trailing seam to the floor takes 250 displayed pixels. The bury travel instead scales the 100px flat travel by the pane's average scale of 2 and reports 200px. A 255px drag reaches the floor and is counted as 55px of overshoot, arming the default 24px action when the pointer has moved only 5px past the floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bury travel uses a pane's fixed affine frame for a nonlinear seam path
- confidence: sure

## Frozen grid columns overlap on nearer rows under tilt
- where: src/layout/warp.ts:419 (mappedSticky)
- scenario: Use two 100px sticky columns over two 100px rows in a 400px-tall tilted grid, with more columns to scroll through. Under tilt 1, the first frozen cell in the far row is about 57px wide and the first frozen cell in the near row is about 67px wide. Once both columns stick, every second-column cell uses one shared inset computed from the first row, leaving about 10px of overlap in the near row.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one transformed sticky inset is shared across rows with different perspective scales
- confidence: sure

## Wrapping an already warped strip skips the outer resize correction
- where: src/layout/warp.ts:1317 (correctStripResize)
- scenario: Resize an aspect-shaped pane in warp(warp(stripStrategy, [bow(0.4)]), [tilt({ tilt: 1 })]) with a horizontal strip and crossAlign: 'start'. Resizing the pane changes the depth at which tilt draws its seam. The outer wrapper skips its correction because the immediate dispatch hook belongs to the inner warp, and the inner warp has no tilt to correct. The seam drifts where the equivalent single warp with both passes follows the pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize correction requires direct strip dispatcher identity
- confidence: sure

## Leaving a tilted fill tile moves the free window away from the grab point
- where: src/layout/warp.ts:1061 (invertEvent)
- scenario: Grab the middle of a floating window that fills a 200px-tall tile and drag into an empty part of the tilted floating layout. The free window is only 40px tall. The tilt inverse uses the grabbed point's distance from the filled frame's near edge, while floating uses the same grab ratio in the smaller free frame. Those frames project at different depths, so the newly freed window's grabbed point jumps away from the pointer.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: design
- cause: the inverse uses the current fill size for a transition to the free size
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 8 findings, files read: 3 -->
