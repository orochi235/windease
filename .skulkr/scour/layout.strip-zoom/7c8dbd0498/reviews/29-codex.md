## A tilted strip divider drifts when resizing a turned pane
- where: src/layout/warp.ts:1331 (correctStripResize)
- scenario: In a 400×400 horizontal strip with crossAlign 'start' and tilt 1, give the left pane a preferred size of 200×100, turn 90°, and a width of 50px. Its rotated footprint is 100×200, so the layout uses a cross extent of 100px at the current width. Drag its right divider 10px right. The divider maps through the old scale of 4/7 and the strip grows by 17.5px. The pane then grows to 135px on the cross axis and changes projection depth, putting the divider near x=120.3 instead of the cursor at x=124.3. The correction already used for aspect-shaped panes is skipped because this pane has no aspect hint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: depth correction detects aspect hints but misses turn-derived cross extents
- confidence: sure

## A desktop corner under swell moves vertically during a horizontal resize
- where: src/layout/warp.ts:881 (swell.invertAffordance)
- scenario: Use a desktop with the southeast resize handle enabled, a 100×100 window at (0, 100), and horizontal swell with gain 2, reach 100, and a stationary hover at x=50. Drag the southeast handle right while holding screen y fixed. The inverse treats the vertical delta as zero in the old pane frame, so the desktop keeps the old height. The new width moves the pane center away from x=50 and reduces the swell on its height, moving the drawn southeast handle upward away from the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: corner inverse uses the old cross-axis scale when the resize changes that scale
- confidence: sure

## A warped floating window cannot switch reliably between scrolled frozen fill targets
- where: src/layout/warp.ts:1555 (warp event forwarding)
- scenario: In a vertically scrolling grid with two frozen header cells side by side, use floating snap 'fill' under tilt. Once the viewport is scrolled, drag a floating window from its filled left header toward the neighboring right header. The event supplies the scrolled cursor and its unscrolled counterpart. The hit loop uses the unscrolled counterpart only for the frame identical to the old fill target. It compares the neighboring frozen header's unscrolled rectangle to the scrolled cursor, so it can clear the fill or select a tile under the header instead of filling the header under the cursor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit testing accounts for scroll only on the current fill target
- confidence: sure

## Floating an already-sized tab into a tilted desktop places it below the requested point
- where: src/layout/warp.ts:1447 (warp float.place)
- scenario: Move a tab with a preferred size of 100×100 into a 400×400 tilted desktop with tilt 1 and clamp false using floatNode, passing the container size and at=(200, 150), and omitting the optional size override. The incoming tab is absent from the destination incumbents, so warp inverts its top-left as a freestanding point. The desktop then draws that corner at the depth of the 100px-tall window's bottom edge and displays it around (200, 159.6) instead of (200, 150).
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout-types.ts
- size: function
- cause: the float hook lacks the incoming child's existing size on an unsized transfer
- confidence: sure

## Floating fill can select the obscured tile where tilted rows overlap
- where: src/layout/warp.ts:1568 (warp event forwarding)
- scenario: Tilt the inner grid of floatingStrategy with tilt 1 and horizon 0.5 in a 400×600 viewport. Use snap 'fill', one 100px-wide column and 100px rows, and wrap the floating strategy in swell with reach 100 and lift 1. With two tiles in row order, the drawn rows overlap at (120, 185). Their depths are 0.833 and 0.667, which the React bindings both round to z-index 1, so the second tile paints over the first there. Drag a floating window through that point with hover tracking active. The outer warp's fill picker compares the fractional depths and fills the first tile under the visible second tile.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: floating fill ranks fractional depths while the renderer ranks rounded depths
- confidence: sure

## Nesting a strip warp disables the depth correction for aspect-shaped panes
- where: src/layout/warp.ts:1317 (correctStripResize)
- scenario: Use a 400×400 horizontal strip with 100px-wide square panes, aspect 1 and crossAlign 'start'. With warp(stripStrategy, [bow(0.3), tilt({ tilt: 1 })]), the correction keeps the first divider on the pointer when it grows the first pane. Compose the same passes as warp(warp(stripStrategy, [bow(0.3)]), [tilt({ tilt: 1 })]) and drag the divider 10px right. The outer warp sees the inner warp's forwarded dispatcher instead of dispatchStrip, and the inner warp sees only bow. Neither corrects the resize for the change in perspective depth, so the resulting divider misses the cursor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize correction depends on the immediate strategy and pass list
- confidence: sure

## A tilted divider can miss a hide gesture after reaching the pane floor
- where: src/layout/warp.ts:224 (mapResult)
- scenario: In a 400×400 horizontal neighbor-resize strip with crossAlign 'start', overshoot 'hide', and a 20px bury threshold, give the left pane width 100 and aspect 1, and the right pane width 250 and min width 50. Under tilt 1 with vanishX=400, the seam begins at x≈228.6 and reaches the right pane's floor at x=320. Drag it right in one pointer move to x=345 and release. That is 25px past the rendered endpoint, but the reported bury travel is about 114.3px because the endpoint uses the original pane's scale. The gesture counts only about 2.1px of overshoot and fails to hide the pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bury travel projects the endpoint using a fixed frame while resizing changes the frame's depth
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 7 findings, files read: 3 -->
