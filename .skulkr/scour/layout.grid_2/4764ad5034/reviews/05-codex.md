## A grid with fixed rows cannot grow sideways through its span handles
- where: src/layout/grid/resize.ts:29 (spanLimits)
- scenario: With `{ rows: 1, resizable: true }` and two ordinary one-cell panes, layout derives two columns. A width-two span on the first pane would make layout derive three columns and retain both panes, but the fast reach probe holds the original two columns fixed and gives the handle a maximum of one.
- evidence: read
- severity: medium
- size: function
- cause: reach freezes auto-derived column count
- confidence: sure

## An intermediate span can evict a sibling even when the advertised maximum fits
- where: src/layout/grid/resize.ts:140 (dispatchGrid)
- scenario: In a resizable 3-column grid capped at 3 rows, flow panes in this order with spans 1×2, 1×1, 1×1, and 1×2. Growing the third pane to width three fits all four panes because its full-width block lands in the bottom row. Growing it to width two puts it in the middle row and leaves no vertical pair for the last pane. The handle advertises three, but a single ArrowRight writes the unsafe width two because the fast path skips settlement for growth.
- evidence: read
- severity: high
- size: function
- cause: maximum reachable span is treated as a contiguous safe range
- confidence: sure

## A span drag can grow again on the next pixel after its pane reflows
- where: src/layout/grid/resize.ts:127 (dispatchGrid)
- scenario: In a 300px-wide, three-column resizable grid containing three single-cell panes, drag the third pane's right edge from x=300 to x=350. The pane becomes two columns and reflows from x=200 to x=0 on the next row. Moving just one more pixel to x=351 asks for four columns relative to the new origin and writes three, although the pointer has traveled only one pixel since the previous snap.
- evidence: read
- severity: medium
- size: design
- cause: quantized pointer travel uses the pane's latest reflowed origin
- confidence: sure

## A span handle can grow the pane while the pointer moves toward shrink
- where: src/layout/grid/resize.ts:129 (dispatchGrid)
- scenario: In a grid with 8px cells and the default React handle hit padding, grab a span handle five pixels to the right of the pane's trailing edge and move left half a pixel. The pointer is still more than half a cell past the edge, so it rounds to a larger span. React supplies the initial grab offset, which should keep this gesture at its starting span.
- evidence: read
- severity: medium
- size: function
- cause: ignored pointer grab offset
- confidence: sure

## Pixel seams with shares on both sides lag behind the pointer
- where: src/layout/grid/seams.ts:56 (seamAt)
- scenario: In a 500px grid with columns `[{ share: 1 }, 100, { share: 1 }]`, drag the seam after the middle column from x=300 to x=340. Dispatch increases the middle track to 140px, shrinking each share to 180px. The seam ends at x=320. It takes an 80px increase in the middle track to put the seam at the cursor.
- evidence: read
- severity: medium
- size: function
- cause: seam travel ignores redistribution into preceding shares
- confidence: sure

## End-aligned pixel seams can resize a track without moving the seam
- where: src/layout/grid/seams.ts:59 (seamAt)
- scenario: In a 250px-wide grid with two occupied 150px pixel tracks and `justify: 'end'`, the overflow geometry starts at x=0 and the internal seam sits at x=150. Dragging left to x=130 increases the second track to 170px, but the seam stays at x=150. Shrinking the second track also leaves the seam stationary until the 50px of overflow is gone. The handle assumes the alignment offset is active throughout.
- evidence: read
- severity: medium
- size: function
- cause: end alignment travel model ignores overflow
- confidence: sure

## Compaction can spend the last capacity slot on an unpinned pane
- where: src/layout/grid/tiling.ts:71 (resolveTiling)
- scenario: Set `{ cols: 1, maxItems: 1, compact: 'up' }`. Place an unpinned pane at row zero and a pinned pane at row one of the same column. The compact reservation sorts by stated row again, takes the unpinned pane, and stops at the item cap. The pinned pane should survive and compact into the first row.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: compaction order overrides capacity priority
- confidence: sure

## A compacted pane can fill a row that drop acceptance counts as empty
- where: src/layout/grid/strategy.ts:53 (canAccept)
- scenario: In a two-column grid with `maxRows: 1` and `compact: 'up'`, a two-column pane with a saved cell at row 9 compacts into row zero and fills the grid. An incoming one-cell pane passes the area check because the compacted pane contributes zero area at its saved row. The drop commits and the incoming pane goes to `unplaced`, although the row was already completely occupied.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: capacity check clips the saved row before compaction
- confidence: sure

## Same-grid cell previews skip the capacity check used by the drop engine
- where: src/layout/grid/strategy.ts:67 (getDropPreview)
- scenario: In a two-column, one-row grid with `maxItems: 1` and one visible pane already withheld, request a same-grid cell preview moving the placed pane from column 0 to column 1. The preview reports `accepted: true` because the pane is already a child. The drag engine checks `canAccept` for a same-parent cell intent and refuses the same two-child result. Ordinary same-parent reorder and cell placement have different acceptance rules.
- evidence: read
- severity: low
- size: function
- cause: reorder bypass is also applied to cell placement
- confidence: sure

## Grid config diagnostics say an active row cap is ignored
- where: src/layout/grid/strategy.ts:50 (gridStrategy.configConflicts)
- scenario: With `{ cols: 2, rows: 3, maxRows: 1 }`, the diagnostics mark `rows` ignored because `cols` is set and also mark `maxRows` ignored because `rows` is present. Layout actually honors `maxRows: 1` and withholds a third one-cell pane.
- evidence: read
- severity: low
- size: function
- cause: independent diagnostics disregard dimension precedence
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

<!-- done: 10 findings, files read: 8 -->
