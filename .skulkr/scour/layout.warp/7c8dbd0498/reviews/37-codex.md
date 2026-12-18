## Tilt uses the wrong pane height when placing a floating child with a fixed size
- where: src/layout/warp.ts:1722 (warp float.place)
- scenario: Float a child with preferred size 120×100 and retained strip placement size { h: 200 } into a tilted floating strategy, without an explicit tear size. Warp inverts the requested corner at the depth of a 200-pixel-tall pane. Floating uses the 100-pixel preferred height, so the drawn corner misses the requested point on both axes away from the vanishing line.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: generic item size differs from floating layout size
- confidence: sure

## A sticky spanning pane can overlap a magnified frozen track
- where: src/layout/warp.ts:518 (mappedSticky)
- scenario: In a grid with two frozen rows, place a cell in the right column of the first row and a cell spanning both columns in the second. Use vertical swell to magnify the first row and scroll until both rows stick. The second row uses the shift at its left edge, where there was no first-row cell, so the right half of its span overlaps the expanded first-row cell.
- evidence: read
- severity: medium
- size: function
- cause: sticky stacking samples only the span's first lane
- confidence: sure

## Swell skips geometry carried only in channels when no panes are placed
- where: src/layout/warp.ts:895 (swell.apply)
- scenario: Wrap a custom strategy that emits registered channel rectangles for empty drop slots, with empty placements and affordances. Hover with swell gain 2 or nonzero lift. The slots remain in flat coordinates even though Warp inverts pointer coordinates through the active swell field. The same slots are transformed once the strategy places its first child.
- evidence: read
- severity: low
- size: line
- cause: early exit ignores registered channel rectangles
- confidence: sure

## A swelled desktop corner drifts vertically when dragged horizontally from the top
- where: src/layout/warp.ts:1472 (warp compose)
- scenario: Use a desktop with resizable windows and horizontal swell with reach 100 and lift 40. With a stationary layout pointer at x=50, drag the northeast handle of a window spanning x=0–100 to the right by 30 pixels, with dy=0. Its center moves away from the swell focus, so the top edge rises less and the handle drops below the pointer. The southwest and southeast handles receive pane-aware inversion that compensates for a change in lift, while northeast has only the affordance-frame inverse.
- evidence: read
- severity: medium
- size: function
- cause: pane frames are captured only for south resize edges
- confidence: sure

## Tilted preview cursors and cell hit tests use different points inside the same pane
- where: src/layout/warp.ts:1440 (warp compose)
- scenario: Wrap a custom cell-drop strategy that uses both its cell hit hook and preview cursor to resolve placement within a pane. Put a 100-pixel-tall pane at y=0, use tilt 1 in a 400-pixel viewport, and point at y=45 inside the drawn pane. The pane-frame inverse used by cellAt puts the point just inside the flat pane. The global inverse used for the preview cursor puts it above y=0, so a preview that highlights under its cursor loses the highlight even though the drop hook targets the pane.
- evidence: read
- severity: low
- size: design
- cause: preview inversion ignores pane depth
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 5 findings, files read: 3 -->
