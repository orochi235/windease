## A tracked resize handle can advertise movement when every write is refused
- where: src/layout/grid/seams.ts:169 (seamAt)
- scenario: Put two panes in pixel columns [4, 100] in a 106px-wide resizable grid with default squeeze. The seam after the first column reports a range of 4–6px, but draggedTracks rejects every pointer or keyboard change because its writable minimum is 8 and its maximum is 6. The grid should suppress the handle when nothing can be written.
- evidence: read
- severity: low
- size: function
- cause: visual bounds include extents below the writable floor
- confidence: sure

## Grid admission accepts drops that evict a pane when the width determines column count
- where: src/layout/grid/strategy.ts:95 (gridStrategy.canAccept)
- scenario: Use a 200px-wide grid with cell.w = 100 and maxRows = 1, containing two ordinary panes. Drop a third pane without cell targeting. Admission has no known column cap and returns true, although layout fits exactly two columns. An append leaves the arrival invisible, and an insertion at the start makes an existing pane unplaced. This measured full grid should refuse the arrival just as an equivalent explicit two-column grid does.
- evidence: read
- severity: medium
- fix: src/layout/grid/admission.ts, src/dnd/DragEngine/accept/check.ts, src/layout-types.ts
- size: design
- cause: admission omits measured columns
- confidence: sure

## A row resize can change a locked pane's width through a temporarily visible row
- where: src/layout/grid/seams.ts:28 (visibilityStops)
- scenario: In a 100×200 grid with one column, row tracks [120, 60, 150], gap -100, resizable true and overflowMode 'unplaced', give the third pane minSize.w = 200 and lock.resize on the second pane. The third row starts above the frame at the initial height, fits when the first track grows to 150, and overflows the bottom at 200. Both resize endpoints show two rows, so the seam records no visibility stops. Its affects list omits the second pane even though dragging the first track to 150 widens the second pane from 100 to 200, bypassing its resize lock.
- evidence: read
- severity: medium
- size: function
- cause: equal endpoint counts hide intermediate row visibility changes
- confidence: sure

## Split track handles drift away from a sticky pane spanning overlapping tracks
- where: src/layout/grid/sticky.ts:146 (stickCells)
- scenario: Use row tracks [20, 100], gap -40 and a y-sticky pane spanning both rows and both columns, with the internal column seam split into bands by Warp. The spanning pane is excluded from that seam’s neighbor list because it straddles the seam, so Warp cannot recover its translation from a neighbor. The pane's top is -20 and its sticky inset is 0. The seam band starting at row 0 has y = 0, so it needs a 20px inset to preserve its offset from the pane. It is given row 0's inset of 0 instead, and sticks 20px above its intended position.
- evidence: read
- severity: low
- size: function
- cause: band inset uses track order instead of the spanning pane's translation
- confidence: sure

## Moving a pane within a capped compact grid can silently unplace another pane
- where: src/layout/grid/strategy.ts:176 (gridStrategy.cellAt)
- scenario: Set cols = 2, maxRows = 2, compact = 'up' and drop.cell = 'displace'. Place A at (0,0), B at (0,1) and the dragged pane at (1,0). Drop the dragged pane on A. The trial puts the source first at (0,0), pushes A to (0,1) and drops B beyond the row cap. The cell is accepted because the source landed and the local-drop trial skips checking that residents survived. Reject the cell when displacement would send an existing pane out of the grid, as the same trial does for an external source.
- evidence: read
- severity: medium
- size: line
- cause: resident preservation applied only to external arrivals
- confidence: sure

## Files read

src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 5 findings, files read: 5 -->
