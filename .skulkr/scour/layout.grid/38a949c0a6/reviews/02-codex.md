## Height clipping keeps a pane whose span crosses the cutoff
- where: src/layout/grid.ts:681 (gridGeometry)
- scenario: In a 250px-high single-column grid with 100px fixed rows and overflowMode 'unplaced', place a one-row pane at row 0 and a two-row pane at row 1. The cutoff keeps two rows, but the second pane survives and extends to y = 300 while reported vertical overflow is zero. With 100px pixel row tracks, the same cutoff silently crops the pane to one track. The second pane should be withheld because its full span does not fit.
- evidence: read
- severity: medium
- size: function
- cause: row clipping ignores the end of a reserved span
- confidence: sure

## A small height reduction can discard every row after the first
- where: src/layout/grid.ts:714 (gridGeometry)
- scenario: Twelve single-column panes with 40px minimum heights and overflowMode 'unplaced' in a 400px viewport can fill ten rows. The row cutoff divides the available height by heightFor(1), which is 400px, so the grid shows only one pane.
- evidence: read
- severity: high
- size: line
- cause: fit count uses the one-row stretched height in place of the minimum track height
- confidence: sure

## A collapsed row can cause a visible row to be withheld before it gives back its height
- where: src/layout/grid.ts:698 (gridGeometry)
- scenario: With one column, three 60px fixed rows, a 120px viewport and overflowMode 'unplaced', collapse the middle row's only child to zero. All three rows fit after collapse, but clipping runs first and sends the third pane to unplaced. A 120px layout should render both open 60px panes.
- evidence: read
- severity: medium
- size: function
- cause: overflow cutoff precedes collapsed-track sizing
- confidence: sure

## A fixed-track resize can resize a locked share-track pane
- where: src/layout/grid.ts:951 (trackSeams)
- scenario: In a 300px grid with tracks.cols [100, { share: 1 }], lock the second pane's resize axis. The first seam only lists panes in column 0 as affected, so the host lets it drag from 100px to 150px, resizing the locked second pane from 200px to 150px.
- evidence: read
- severity: medium
- size: function
- cause: the affected list omits share tracks resized by a pixel-track change
- confidence: sure

## Share tracks report overflow even when all floors fit
- where: src/layout/grid.ts:527 (trackSizes)
- scenario: In a 300px-high grid with two row tracks of shares 1 and 4, a common minimum height of 100px, and overflowMode 'unplaced', the tracks resolve to 100px and 240px. The second pane is withheld even though pinning the first track at its floor leaves a valid 100px and 200px allocation.
- evidence: read
- severity: medium
- size: function
- cause: independent floor clamping does not redistribute the remaining track space
- confidence: sure

## An uncapped grid can withhold a pane that fits by adding columns
- where: src/layout/grid.ts:404 (resolveTiling)
- scenario: With rows: 1 and no column cap, reserve column 2 for one pane and give a flowed sibling a three-column span. The starting width and growth ceiling are both four columns, leaving only two free columns to the left and one to the right. The sibling goes unplaced even though the grid is free to grow to six columns and place it in columns 3–5.
- evidence: read
- severity: medium
- size: function
- cause: the width ceiling counts span widths but omits stranded space around explicit reservations
- confidence: sure

## Drop acceptance rejects a grid whose reserved spans fit
- where: src/layout/grid.ts:327 (fitsCapacity)
- scenario: In a 2×2 capped grid, place a pane at column 1, row 0 with a requested 2×2 span, then put a unit pane in column 0. A drop of another unit pane should fill the last cell. The actual reservation clips the first pane to 1×2, but acceptance charges it for four cells and rejects the drop. This does not require packing to detect.
- evidence: read
- severity: medium
- size: function
- cause: the capacity estimate ignores bounds relative to explicit cell origins
- confidence: sure

## A span seam can grow a pane until a visible sibling disappears
- where: src/layout/grid.ts:1074 (layoutGrid)
- scenario: Two panes fill a 200px-high, single-column grid with fixed 100px cells, resizable enabled and overflowMode 'unplaced'. The first pane's vertical seam advertises a span of two. Moving to that span puts the second pane into row 2, where the height cutoff withholds it despite the documented guarantee that a span resize keeps siblings placed.
- evidence: read
- severity: medium
- size: design
- cause: advertised and dispatched span reach ignore viewport clipping
- confidence: sure

## Home and End move a grid span by only one cell
- where: src/layout/grid.ts:1252 (dispatchAffordance)
- scenario: In a resizable four-column grid with 100px cells and room to grow, pressing End on a pane spanning one column sends dx = 3 from AffordanceHandle. Grid divides that cell-count delta by the pixel stride, rounds to zero and steps to span two. End should reach span four and Home should return to span one in a single press.
- evidence: read
- severity: medium
- size: line
- cause: the no-pointer handler interprets cell-count keyboard deltas as pixels
- confidence: sure

## End-justified pixel seams drift away from the pointer
- where: src/layout/grid.ts:1004 (draggedTracks)
- scenario: In a 300px grid with two 100px pixel columns, justify 'end' and resizable enabled, the first seam is at x = 200. Dragging it to x = 220 grows column 0 to 120px, but the origin shifts left to x = 80, leaving the seam at x = 200. Repeated moves resize the pane while the seam stays still.
- evidence: read
- severity: medium
- size: design
- cause: the pointer-to-width conversion assumes a stationary track origin
- confidence: sure

## Sticky cells that span multiple tracks overlap the next sticky cell
- where: src/layout/grid.ts:887 (stickCells)
- scenario: In a sheet with 50px fixed-height rows, mark a heading spanning rows 0–1 and another in row 2 as sticky on y. Once both stick, the next heading gets an inset of 50px and overlaps the lower half of the 100px heading. It should stack below the spanning heading.
- evidence: read
- severity: medium
- size: function
- cause: sticky insets count only the leading track of each marked pane
- confidence: sure

## Sticky cells leave their span resize handles at the unscrolled position
- where: src/layout/grid.ts:906 (stickCells)
- scenario: In a scrolling fixed-cell grid with resizable enabled and no explicit row track sizes, mark a heading sticky on y. Its vertical span handle stays at the heading's layout-time bottom as the heading follows the viewport. A user can no longer grab the handle at the visible heading edge.
- evidence: read
- severity: medium
- size: function
- cause: sticky offsets and stacking are applied only to track seams
- confidence: sure

## A collapsed track captures drop hits intended for the next visible track
- where: src/layout/grid.ts:924 (trackAt)
- scenario: Collapse the middle of three columns to zero with a 10px gap. The middle and last columns start at the same x because the shut track adds no gap. In a row where the last column is empty, a pointer five pixels inside it is reported as the middle column instead, so a cell drop reserves the wrong column.
- evidence: read
- severity: medium
- size: line
- cause: hit testing adds a uniform gap to zero-width shut tracks
- confidence: sure

## Space-between alignment stops short when a zero-height row removes a gap
- where: src/layout/grid.ts:728 (gridGeometry)
- scenario: In a 100px viewport with three fixed 30px rows, collapse the middle row's only child to zero and set align to 'between'. The 40px of slack is split across two nominal gaps, but the shut row suppresses one of them. The last row ends at 80px instead of 100px.
- evidence: read
- severity: low
- size: function
- cause: alignment divides space by the nominal track count instead of the active gaps
- confidence: sure

## A span resize can replace the pane being resized with a previously unplaced sibling
- where: src/layout/grid.ts:1256 (dispatchAffordance)
- scenario: Place three one-cell panes A, B and C in a two-column grid with maxRows: 1. A and B are visible. When B asks to span both columns, it no longer fits after A. C can still fill the second cell, so the reach probe accepts the unchanged count and B disappears when its seam grows. The ceiling should keep B and its already visible siblings placed.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: function
- cause: the reach probe treats the same number of placed panes as the same set
- confidence: sure

## Span bounds use a different packing order from layouts that need pin priority
- where: src/layout/grid.ts:1074 (layoutGrid)
- scenario: In a 3×2 capped grid, let child order be unit panes A and B followed by pinned pane P with a 2×2 span. Layout uses the priority packing because it can place P first and both unit panes in the remaining column, while child-order packing cannot place P. The reach probe starts from that child-order packing of just A and B and considers A's two-column span safe. In the actual priority layout P still reserves its two columns and A is withheld.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: design
- cause: resize probes do not use the same pin-priority packing as layout
- confidence: sure

## An incoming pane loses its span in the drop preview
- where: src/layout/grid.ts:1178 (getDropPreview)
- scenario: Drag a pane with a two-column span into another grid that has room for it. The attached host supplies only its current children and the new id, so the preview helper builds a one-cell ghost. The actual move carries the span and changes the layout again on release. The preview should show the pane's carried span and reserve the same space as the drop.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/layout-types.ts, src/layout/preview-items.ts
- size: design
- cause: preview projection has no layout item for a source outside the container
- confidence: sure

## A count-capped pane still raises the row floor for visible panes
- where: src/layout/grid.ts:676 (gridGeometry)
- scenario: In a 200px-high single-column grid with maxItems: 2 and overflowMode 'unplaced', the first two panes ask for 60px each and the third asks for 300px. The third is withheld by the count cap, but its floor raises every row to 300px and forces the second pane out too. The two admitted panes should fit without constraints from the withheld pane.
- evidence: read
- severity: medium
- size: line
- cause: floor aggregation uses all input items after tiling has selected the survivors
- confidence: sure

## Files read

src/layout/grid-room.ts
src/layout/grid.ts

<!-- done: 18 findings, files read: 2 -->
