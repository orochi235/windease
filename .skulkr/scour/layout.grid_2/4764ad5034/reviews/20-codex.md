## A horizontal track seam sticks different columns to unrelated row positions
- where: src/layout/grid/sticky.ts:91 (stickCells)
- scenario: Wrap a grid with resizable row tracks in Warp with row seam bands. Give the two header rows sticky y positions, for example 0 and 40. The seam below the first row is split into column bands. The first band gets a sticky y of 0 and the second gets 40 because their column indices are looked up as row indices. Both bands should retain the same y inset as the original horizontal seam so they stay at the bottom of the first header row during scrolling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: column bands indexed into row insets
- confidence: sure

## Growing a pixel track with an overlapping gap can exceed the viewport
- where: src/layout/grid/seams.ts:96 (seamAt)
- scenario: Put two panes in pixel columns [100, 20] with gap -80 in a 100px viewport, with resizable enabled and the default squeeze mode. The first column already reaches the right edge. The seam advertises a maximum of 160px and End writes 160px, leaving 60px of width overflow. The width budget credits the full negative gap even though the first track extends farther right than the second. A seam that is already at the viewport limit should only offer shrinking.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: signed gap budget ignores the outermost track edge
- confidence: sure

## An overflowing end-aligned track seam reports an unreachable keyboard minimum
- where: src/layout/grid/seams.ts:226 (trackSeams)
- scenario: Place two 100px pixel columns in a 150px viewport with justify end and resizing enabled. The first seam announces current 100 and minimum 8 in track-width units. Home dispatches a delta of -92 in seam-position units. The seam cannot move left of x=50 because the second column anchors to the right once the grid fits. Home stops there, and the next layout reports a minimum of 50 in position units. The original bounds should use the same rendered position units as dispatch and expose 50 from the start.
- evidence: read
- severity: low
- fix:
- size: line
- cause: position-unit condition differs between rendering and dispatch
- confidence: sure

## Files read

src/layout/grid/reach.ts
src/layout/grid/resize.ts
src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 3 findings, files read: 8 -->
