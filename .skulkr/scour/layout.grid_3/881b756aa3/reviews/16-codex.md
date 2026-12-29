## Track seams advertise a range when dispatch cannot write any size
- where: src/layout/grid/seams.ts:235 (seamAt)
- scenario: In a resizable grid, put one pane in each of two share columns with weights 3 and 1 and give the grid 12 px of width, as can happen while a dashboard is squeezed by a parent seam. The tracks render at 9 and 3 px. The first seam advertises 8–9 px and enables a decrease, but dispatch requires the first track to be at least 8 px and at most 4 px. Every drag and key press is discarded. A pixel seam has the same inconsistency when a 4 px track can grow only to 5 px before reaching the frame edge. The affordance should expose only motion dispatch can apply.
- evidence: read
- severity: medium
- size: function
- cause: visual bounds include sizes excluded by both write floors
- confidence: sure

## A shared frozen boundary raises the seam through unrelated frozen panes
- where: src/layout/grid/sticky.ts:134 (stickCells)
- scenario: Use two tracked columns, with two double-sticky panes side by side in the first row and one double-sticky pane spanning both columns in the second row. The shared boundary in row one raises the entire vertical seam to z=5. In row two it runs through the middle of the spanning pane at z=4 and can grab pointer input there. The seam should rise above frozen panes only along the shared boundary. The same global depth is copied to every segment when Warp splits the seam.
- evidence: read
- severity: medium
- fix: src/layout/grid/seams.ts, src/layout/warp/map-result.ts
- size: design
- cause: boundary tracking discards the cross-axis band after finding any shared edge
- confidence: sure

## Split seam bands drift from a frozen span with overlapping tracks
- where: src/layout/grid/sticky.ts:146 (stickCells)
- scenario: Tilt a resizable tracked grid with row heights 20 and 100, gap −40, and a y-sticky pane spanning those two rows. The first row starts at y=0, the second at y=−20, and the spanning pane starts at y=−20. Both track insets are zero. The first row's vertical seam band is therefore held at the viewport top even though its original offset within the pane is 20 px. Once frozen, that band should stay 20 px below the pane's top, just as the unsplit pane seam preserves its offset.
- evidence: read
- severity: low
- size: function
- cause: band inset uses its track index without preserving the owning pane's translation
- confidence: sure

## Direct grid previews report a reorder they did not apply
- where: src/layout/grid/strategy.ts:32 (previewLayout)
- scenario: Call the public strategy's layout with two ordinary items in order [a, b], two columns, and a preview with insertId b, insertIndex 0, and reorder true. The LayoutPreview contract calls for b in the first cell. The grid preserves the given order because b already exists, then sets isPreview to true. This leaves a headless caller with a successful-looking preview of the old order.
- evidence: read
- severity: low
- fix: src/layout/grid/drop.ts, src/layout-node-adapter.ts
- size: design
- cause: direct previews and already-projected item orders share a path with no indication of which input it received
- confidence: sure

## The content-height recipe can change the orientation it measured
- where: src/layout/grid/tiling.ts:145 (gridTiling)
- scenario: Follow the documented content-sizing recipe with four unit panes, orientation fit, 400 px of width, an initial 400 px viewport height, and a chosen row height of 50 px. The helper reports two rows, so the host sets its height to 100 px. Layout at 400×100 now fits all four panes in one row, making that row 100 px high. This host has no fixed height and uses ordinary squeeze mode. The recipe needs to account for the fact that fitting compares viewport height as well as width.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: content-sizing documentation assumes row counts are independent of the derived viewport height
- confidence: sure

## Files read

src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 5 findings, files read: 5 -->
