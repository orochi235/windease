## Split seams drift out of a frozen spanning header when tracks run backward
- where: src/layout/grid/sticky.ts:146 (stickCells)
- scenario: A heading sticky on y spans two 40px rows with gap -60. The rows start at y=0 and y=-20, so the heading's rectangle starts at -20. After vertical scrolling pins the heading, the first band of a split column seam should sit 20px below the heading's top. Both row insets are 0, so the first band instead sticks at the top and loses the heading's 20px offset. The unsplit seam on a spanning pane already accounts for its offset from the pane's rectangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cross-axis band inset ignores the spanning pane's translation
- confidence: sure

## A track seam advertises leftward keyboard travel at its leftmost rendered position
- where: src/layout/grid/seams.ts:337 (trackSeams)
- scenario: In a 500px-wide scrolling grid with three occupied columns sized [{ share: 1 }, 100, 100], the seam after the middle track is at x=400. Moving the middle width anywhere from 8 to 400 leaves the seam at x=400 because the leading share absorbs the change. The handle nevertheless reports valueNow 100, valueMin 8 and atMin false. Home and Left dispatch negative deltas that draggedTracks cannot realize, leaving a handle that reports it can move left even though x=400 is its leftmost position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: track widths used as bounds for rendered motion with a plateau
- confidence: sure

## Grid renders a pixel seam whose entire resize range is unwritable
- where: src/layout/grid/seams.ts:181 (seamAt)
- scenario: In a 300px-wide resizable grid with occupied pixel columns [4, 294], the seam after the first track advertises 4–6px of width. Drawing tests the projected move from 4 to 6, but dispatch requires at least 8px and refuses the range for every pointer and keyboard input. A narrow track beside a large fixed track therefore exposes a dead resize handle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: seam emission tests projected limits before applying writable limits
- confidence: sure

## Dragging a compacted pane down onto another celled pane can refuse a valid reorder
- where: src/layout/grid/strategy.ts:210 (gridStrategy.cellAt)
- scenario: In a one-column compact grid with drop.cell set to 'displace', place A, B and C explicitly at rows 0, 1 and 2. Drag A onto C. The trial gives B row 0, A row 1 and C row 2, so all residents fit and A is immediately before C. The hit test insists A must occupy C's old row 2, rejects both trials, and returns no cell. It needs to account for gravity closing the gap left by A above the target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trial compares the new placement with the target's pre-removal row
- confidence: sure

## Files read

src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 4 findings, files read: 5 -->
