## A tracked seam can resize a locked pane between its advertised endpoints
- where: src/layout/grid/seams.ts:245 (trackSeams)
- scenario: Use three pixel columns [10, 8, 20], gap -50, a 52px viewport, and a resize-locked pane spanning all three columns. The seam after the second column can grow its track from 8 to 92px. The pane's bounding width is 92px at both endpoints, so the seam omits it from affects. At 50px the pane is only 50px wide, so dragging the enabled seam resizes a locked pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint-only size comparison for an overlapping pixel track
- confidence: sure

## Shrinking an overlapping pixel column can introduce horizontal overflow
- where: src/layout/grid/seams.ts:119 (seamAt)
- scenario: Two 100px pixel columns with gap -150 exactly fit a 150px viewport in squeeze mode. The seam after the first column allows shrinking it to 8px. This moves the second column's start from -50px to -142px and increases the occupied width from 150px to 242px. The seam should constrain the resize by the full occupied interval on both sides.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pixel resize budget ignores the leading edge and assumes shrinking always saves room
- confidence: sure

## Direct grid previews accept a cell drop that the strict cell probe refuses
- where: src/layout/grid/strategy.ts:35 (previewLayout)
- scenario: Call the documented strategy layout entry point with two fixed columns, a resident in column 0, drop { cell: true, fit: 'refuse' }, and a preview inserting a two-column pane at column 1 of that row. The preview clamps the pane to one column, finds its placement, and returns isPreview true. Probing that same cell with the same incoming item invokes fitsStrict and refuses it because the full span does not fit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strict span validation is local to cellAt
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 3 findings, files read: 6 -->
