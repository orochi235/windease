## Horizontal seam bands inherit sticky row insets from their column indexes
- where: src/layout/grid/sticky.ts:90 (stickCells)
- scenario: In a resizable grid with pixel row tracks, a sticky top heading, and a horizontal seam after a later nonsticky row, apply Warp with an active x-axis swell so the horizontal seam is split into column bands. Band zero gets the heading row's y inset because its column index is zero. On vertical scroll that segment sticks at the heading while the rest of the same seam scrolls. The band should follow its seam's row on y and its own column on x.
- evidence: read
- severity: medium
- size: function
- cause: column band indexes used as row indexes
- confidence: sure

## A tracked row resize can change a resize-locked pane's width
- where: src/layout/grid/seams.ts:220 (trackSeams)
- scenario: Lay out one column and three rows of 30, 60 and 30 pixels in a 100-by-100 grid with overflowMode 'unplaced'. Lock resize on the first pane and give the third pane a minimum width of 200. The third row is initially culled. Drag the second row's seam to shrink it to 40, revealing the third pane. Its width floor expands the first pane from 100 to 200 pixels, although the seam's affects omits the first pane because its height never changes. The lock should prevent that width change.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: function
- cause: resize effects measured only on the dragged axis
- confidence: sure

## Overlapping pixel tracks allow a seam to grow beyond the grid's width budget
- where: src/layout/grid/seams.ts:96 (seamAt)
- scenario: In a container 100 pixels wide with two occupied pixel columns of 100 and 20 pixels and gap -50, the first column already reaches the right edge. In squeeze mode the first seam still advertises a maximum width of 130 and can write it, so the first pane extends 30 pixels outside the container. The budget needs to account for the first column's far edge even though the last column ends before it.
- evidence: read
- severity: medium
- size: function
- cause: sum of overlapping track advances used as outer extent
- confidence: sure

## An overflowing end-aligned seam exposes keyboard bounds in different units from its dispatch
- where: src/layout/grid/seams.ts:226 (trackSeams)
- scenario: End-align two 100-pixel columns in a 190-pixel-wide container. The final seam advertises valueNow 100 and valueMin 8 in track-width units because it is currently overflowing and seam.shift is zero. Home sends -92, but draggedTracks applies that delta to the seam's x position. Once the second column shrinks to 90 pixels, end alignment holds the seam at x=190 and the handle disappears. The advertised minimum describes a change that this keyboard path cannot reach. Use matching units for bounds and dispatch.
- evidence: read
- severity: medium
- size: function
- cause: inconsistent end-alignment unit selection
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

<!-- done: 4 findings, files read: 8 -->
