## End alignment removes the last pixel resize seam even when the grid can scroll
- where: src/layout/grid/seams.ts:79 (seamAt)
- scenario: Set resizable, justify 'end', overflowMode 'scroll', and two 50px column tracks in a 100px viewport with both columns occupied. The seam after column two is omitted because there is no following track. Growing column two to 60px would instead make the 110px grid overflow, disable the end-alignment offset, and move that seam from x=100 to x=110. The last column loses its outer resize control precisely at the point where the user could drag it into scroll overflow.
- evidence: read
- severity: medium
- size: function
- cause: end-aligned seam selection assumes the trailing edge stays fixed through overflow
- confidence: sure

## Space-between alignment prevents the last pixel seam from growing into scroll overflow
- where: src/layout/grid/seams.ts:68 (seamAt)
- scenario: In a resizable 200px-high grid with two occupied pixel rows of 50px and 100px, align 'between', and overflowMode 'scroll', the bottom row ends at y=200 because the gap absorbs 50px. The bottom seam is suppressed. The allowed scroll resize to a 160px bottom row would exhaust that gap and move the bottom edge to y=210, so the seam has usable outward travel.
- evidence: read
- severity: medium
- size: function
- cause: trailing seam suppressed before projecting its scroll limit
- confidence: sure

## A direct within-grid reorder preview ignores its insertion index
- where: src/layout/grid/strategy.ts:34 (previewLayout)
- scenario: Call the exported strategy's layout with two flowing items in order A, B and a contents-only preview for A with reorder true and insertIndex 1. The LayoutStrategy.layout contract places A at the supplied index. The grid treats A's presence as proof that the caller already moved it, keeps A in the first cell, and reports isPreview true. A host calling the strategy directly sees the old order during hover and B, A after committing the reorder.
- evidence: read
- severity: medium
- fix: src/layout/grid/drop.ts, src/layout-types.ts
- size: design
- cause: same-child previews conflate original and already-spliced item lists
- confidence: sure

## A direct strict cell preview accepts a truncated span
- where: src/layout/grid/strategy.ts:39 (previewLayout)
- scenario: In a two-column grid with drop.cell true and drop.fit 'refuse', preview an incoming pane with span.cols 2 in column 1, row 0. The grid packs it as a one-column pane, sees that its id is placed, and returns isPreview true. The same strategy's cellAt rejects that origin for the same pane because its full span cannot land. A custom host supplying a cell via LayoutPreview gets a different answer from a host using cellAt.
- evidence: read
- severity: medium
- size: function
- cause: preview acceptance checks placement identity without checking strict span fit
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 4 findings, files read: 6 -->
