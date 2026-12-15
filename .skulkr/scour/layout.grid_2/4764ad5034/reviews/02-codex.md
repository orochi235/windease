## Growing to an intermediate span can hide a sibling even when the advertised maximum fits
- where: src/layout/grid/resize.ts:142 (dispatchGrid)
- scenario: Set `cols: 4, maxRows: 2, resizable: true` and flow A (1×1), B (2×1), C (1×2) in that order. At A's width 1, C fits in column 3. At width 3, B wraps to the second row and C again fits in column 3. But at width 2, A and B fill row 0 and C goes unplaced. The handle advertises 3, and one ArrowRight from 1 commits 2 without checking the resulting layout. A resize should preserve C.
- evidence: read
- severity: medium
- size: function
- cause: treating a maximum found by a non-monotone search as a continuous legal range
- confidence: sure

## Span drags ignore the grab offset captured by the handle
- where: src/layout/grid/resize.ts:127 (dispatchGrid)
- scenario: On a 20px fixed-column grid, grab a span seam 4px to the right of its center inside the padded hit target and move right by 7px. The absolute pointer is now 11px past the edge, so the pane grows by one cell even though the pointer traveled less than half a cell. The host supplies `grabOffset` for this stepped affordance, so snapping should use the motion from the grabbed position.
- evidence: read
- severity: medium
- size: line
- cause: using raw pointer position for a stepped seam
- confidence: sure

## End-aligned pixel seams resize the wrong track while overflowing
- where: src/layout/grid/seams.ts:59 (seamAt)
- scenario: Give a 300px scrollable grid two 160px pixel columns with `justify: 'end'` and no gap. The overflowing grid starts at x=0 and the interior seam is at x=160. Drag it right by 10px. The code shrinks column 2 to 150px, leaving the grid overflowing and the seam at x=160. To move the seam while overflowing, the gesture must resize the leading track.
- evidence: read
- severity: medium
- size: function
- cause: applying the end-aligned resize rule even when alignment contributes no offset
- confidence: sure

## An end-justified share seam can advertise motion while its position is fixed
- where: src/layout/grid/seams.ts:104 (seamAt)
- scenario: In a 300px grid with three equal share columns, one item in the first column, and `justify: 'end'`, the first column starts at x=200 and the seam after it sits at x=300. Drag the seam left by 20px. The shares make column 1 shrink to 80px and justification moves its start to x=220, so the seam remains at x=300. The seam should be omitted when it has no travel.
- evidence: read
- severity: medium
- size: function
- cause: computing share seam travel without the occupied-column alignment
- confidence: sure

## Growing a pixel row seam can silently unplace a share row
- where: src/layout/grid/seams.ts:73 (seamAt)
- scenario: Use a 300px-high one-column grid with row tracks `[100, { share: 1 }]`, `overflowMode: 'unplaced'`, and one pane per row with a 100px minimum height. The first seam advertises a 300px maximum. Dragging it to 250px leaves only 50px for row 2, whose 100px floor pushes it past the bottom and makes its pane disappear. The first row can grow to 200px while keeping both rows placed.
- evidence: read
- severity: medium
- size: function
- cause: pixel seam bound budgets fixed tracks and gaps but omits live share floors
- confidence: sure

## A span handle is exposed even when neither direction can resize safely
- where: src/layout/grid/resize.ts:64 (spanLimits)
- scenario: In a 3-column, 2-row grid, flow A (2×1), B (1×2), and C (2×1). All fit. With A at width 1, B takes the middle column and splits the space C needs. With A at width 3, B cannot fit. The handle advertises a minimum of 1 and accepts focus, but dispatch rejects shrinking and the maximum is already 2. The handle should be absent when there is no legal change.
- evidence: read
- severity: low
- fix: src/layout/grid/layout.ts
- size: function
- cause: hard-coded lower span bound without checking whether any smaller span settles
- confidence: sure

## Compact cell drops count a clipped span that compaction never applies
- where: src/layout/grid/strategy.ts:85 (cellAt)
- scenario: In a 2×2 compact grid, put a 1×1 pane at (0,0) and a 1×2 pane at (1,0). Drag another 1×2 pane from a different grid onto (0,1). Cell hit-testing clips the drag to one row and capacity counts all three panes as four cells, so hover admits the drop. Compaction keeps the dragged pane two rows tall and tries to place it under the first pane, leaving it unplaced. The hit-test and capacity check should use the compact span rule.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: hit-testing and capacity apply non-compact row clipping to compact layout
- confidence: sure

## Compact tiling gives a maxItems slot to an unpinned cell ahead of a pinned pane
- where: src/layout/grid/tiling.ts:71 (resolveTiling)
- scenario: Use `cols: 3, maxItems: 1, compact: 'up'` with a pinned flowing pane and an unpinned pane at cell (0,0). The compact reservation fills the only slot with the unpinned pane before it considers flow, and the pinned pane is unplaced. Turning compact off keeps the slot for the pin. Changing row compaction should preserve the grid's pin-first capacity rule.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: compact reservation bypasses the capacity slots set aside for pinned flow items
- confidence: sure

## Grid diagnostics say an effective row cap is ignored
- where: src/layout/grid/strategy.ts:50 (gridStrategy.configConflicts)
- scenario: Set `cols: 2, rows: 3, maxRows: 1` and lay out three ordinary panes. The config checker warns that `maxRows` is ignored because `rows` is present. The explicit column count already suppresses `rows`, so `maxRows: 1` takes effect and sends the third pane to `unplaced`. The warning should match the effective options.
- evidence: read
- severity: low
- size: function
- cause: conflict rules treat an ignored option as active
- confidence: sure

## A tracked seam jumps to the pointer when grabbed off-center
- where: src/layout/grid/seams.ts:209 (draggedTracks)
- scenario: In a start-aligned grid with two 100px pixel tracks and spare width, press 4px to the right of the first seam's center inside the padded hit target and move 1px right. The code treats the pointer as 5px of travel and changes the track to 105px. A 1px drag from that grip position should produce 101px.
- evidence: read
- severity: low
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: comparing the pointer with the seam center without preserving the initial grab offset
- confidence: sure

## Share seams can discard repeated keyboard steps because of the chosen weight scale
- where: src/layout/grid/seams.ts:249 (draggedTracks)
- scenario: Give a 4000px-wide grid two columns weighted `{ share: 0.01 }` each. They each render 2000px wide. An 8px keyboard step proposes shares 0.01004 and 0.00996, which both round back to 0.01, so every keypress is discarded. With weights of 1 and 1 the same visible layout responds to the same keypress. Equal proportions should have the same resize behavior regardless of the scale used to express them.
- evidence: read
- severity: low
- fix: src/layout/grid/tracks.ts
- size: function
- cause: quantizing dimensionless weights at a fixed absolute scale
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

<!-- done: 11 findings, files read: 8 -->
