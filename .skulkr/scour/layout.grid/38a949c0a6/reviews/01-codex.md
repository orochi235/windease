## Unplaced mode drops rows that fit at their minimum height
- where: src/layout/grid.ts:714 (gridGeometry)
- scenario: With one column, three children, a 100px viewport and 40px minimum cell heights, the three rows do not fit. The fallback divides by heightFor(1), which is 100px, so it keeps one row instead of the two 40px rows that fit.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: line
- cause: single-row fill height used as row floor
- confidence: sure

## Rows removed for height overflow do not remove spans crossing the cutoff
- where: src/layout/grid.ts:683 (gridGeometry)
- scenario: In a two-column grid with 50px fixed row height, a 100px viewport and unplaced overflow, a child spanning three rows from row zero survives the two-row cutoff. Its uniform rect is still 150px tall, while the result measures overflow using only two rows and reports none.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: function
- cause: height filtering checks the start row only
- confidence: sure

## Height filtering runs before collapsed rows release their space
- where: src/layout/grid.ts:707 (gridGeometry)
- scenario: With fixed 50px rows, a 100px viewport and unplaced overflow, put an empty container collapsed to zero in row zero and open panes in rows one and two. The third pane is discarded before the first row shrinks, although the open panes would fit together after collapse.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: function
- cause: row cutoff uses pre-collapse geometry
- confidence: sure

## Sticky spans overlap the next sticky track
- where: src/layout/grid.ts:887 (stickCells)
- scenario: In one column with fixed 40px rows, a sticky heading spanning rows zero and one is 80px tall. A second sticky heading in row two gets inset 40px. Once both are stuck, they overlap by one row instead of stacking.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: function
- cause: sticky track collection records only the span origin
- confidence: sure

## Cell hit-testing assigns the next track's first pixels to a shut track
- where: src/layout/grid.ts:924 (trackAt)
- scenario: With a 10px gap and a zero-height collapsed first row, the next row begins at the same coordinate. A drop in the first 10px of that row hits row zero instead, because trackAt adds a gap that listedAxis removed after the shut track.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: line
- cause: hit-test assumes uniform gaps between tracks
- confidence: sure

## Capacity rejects a drop that fits after an edge span is clipped
- where: src/layout/grid.ts:327 (fitsCapacity)
- scenario: With three columns and one capped row, an existing child at column two asks for a three-column span. Layout clips it to one cell, leaving room for an ordinary incoming child. Acceptance adds three cells for the existing child and one for the incoming child, and rejects the drop against a capacity of three.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: function
- cause: area estimate omits the explicit cell origin
- confidence: sure

## A celled child can take the last slot from a pinned child
- where: src/layout/grid.ts:393 (resolveTiling)
- scenario: With maxItems set to one, pin a flowing panel in slot zero and give a later unpinned panel an explicit cell. The reservation pass places the unpinned panel first and marks the pinned one unplaced, despite the grid's pin-first capacity rule.
- evidence: read
- severity: medium
- fix: src/layout/grid-cells.ts
- size: design
- cause: explicit reservation bypasses capacity priority
- confidence: sure

## A later pinned child wins a contested explicit cell
- where: src/layout/grid.ts:393 (resolveTiling)
- scenario: Give two children the same explicit cell and pin the second at its existing childOrder index. The priority pass reserves the second child's block and drops the first before the childOrder pass sees it. The documented collision rule gives the cell to the earlier child.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts, src/layout/grid-cells.ts
- size: design
- cause: pin-first capacity order also decides cell collisions
- confidence: sure

## A grid span seam can resize its own panel out of view
- where: src/layout/grid.ts:1074 (layoutGrid)
- scenario: In a three-column, one-row grid, put A with a two-column span first and flow B and C after it. A and B appear and C is unplaced. B's seam offers a three-column span because the reach probe still counts two placed items when B no longer fits and C takes its place. Growing B through the seam makes B itself disappear.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: function
- cause: reach tests placement count without requiring the resized child to survive
- confidence: sure

## A grid span seam can push a visible sibling past the pixel height cutoff
- where: src/layout/grid.ts:1074 (layoutGrid)
- scenario: In one column with 50px fixed rows, a 100px viewport and unplaced overflow, two one-row panels fit. The first panel's vertical seam offers two rows. Growing it to two pushes the second panel below the viewport and unplaces it, although the grid seam promises to stop before a sibling disappears.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts, src/layout/grid-reach.ts
- size: design
- cause: reach uses count caps without the pixel overflow cutoff
- confidence: sure

## The last collapsed track removes a gap that layout still draws
- where: src/layout/grid.ts:634 (heldAxis)
- scenario: In a 100px-high grid with a 10px gap, put one open pane in row zero and one zero-extent collapsed pane in the final row. The open row receives 100px because the gap calculation deducts one gap for the last row, even though listedAxis still places the gap after the open row. The grid incorrectly reports 10px of vertical overflow.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: line
- cause: gap count includes the final shut track
- confidence: sure

## Share-track resize writes the wrong widths when a track starts at its floor
- where: src/layout/grid.ts:1026 (draggedTracks)
- scenario: Use a 300px-wide scrolling grid with shares 1 and 3 and a 100px width floor. The tracks render at 100px and 225px. Moving the first seam 20px right writes shares based on the 325px combined rendered width, but layout distributes only 300px by those shares. The first track lands at about 111px instead of 120px.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: function
- cause: resize inversion treats floored extents as proportional shares
- confidence: sure

## A pixel track seam can resize a child whose resize lock is set
- where: src/layout/grid.ts:951 (trackSeams)
- scenario: In a 300px grid with a 100px pixel column and a share column, put a resize-locked child in the share column. The pixel seam lists only children in its own column as affected. The host permits the drag, and growing the pixel column to 150px reduces the locked child's width from 200px to 150px.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: function
- cause: affected children omit share tracks changed by the pixel allocation
- confidence: sure

## Sticky cells scroll away from their span resize handles
- where: src/layout/grid.ts:904 (stickCells)
- scenario: With resizable enabled, fixed cell heights and an untracked row axis, give the heading cell sticky y and room to grow its row span. Its resize-y handle has no sticky inset because only track seams are updated. After scrolling, the heading stays visible while its handle scrolls away.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: function
- cause: sticky handling recognizes track seams only
- confidence: sure

## Incoming drop previews forget the dragged child's existing span
- where: src/layout/grid.ts:1178 (getDropPreview)
- scenario: Drag a two-column panel from another container into an empty three-column grid. The host supplies the target's items and the incoming id. The fast preview creates a one-column ghost, while the real move retains the panel's two-column span. The preview footprint disagrees with the drop.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/layout/preview-items.ts, src/layout-types.ts
- size: design
- cause: external preview ghost lacks source layout data
- confidence: sure

## Cell drops can commit a span that overlaps an existing explicit cell
- where: src/layout/grid.ts:1202 (cellAt)
- scenario: Drag a two-column panel into a three-column grid with an explicitly placed one-cell panel at column two. Hover at empty column one. The grid offers a cell drop because the origin is free, then the engine commits the cell and the incoming panel vanishes as unplaced because its second column collides.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/layout-types.ts, src/dnd/DragEngine.ts
- size: design
- cause: cell-drop hit test checks the origin without the incoming footprint
- confidence: sure

## Same-parent reorder previews reject drops the engine accepts
- where: src/layout/grid.ts:1185 (getDropPreview)
- scenario: Start with three visible panels, then lower maxItems to two. Drag one of the two rendered panels to reorder within its current grid. The preview rejects the move because the prospective count is still three, while DragEngine bypasses the strategy capacity check for same-parent moves and commits the reorder.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: line
- cause: preview reapplies capacity checks to an existing member
- confidence: sure

## A child withheld by the item cap still controls the placed grid's minimum track size
- where: src/layout/grid.ts:677 (gridGeometry)
- scenario: A scrolling, one-column grid with maxItems one has an ordinary first panel and a second panel with a 300px minimum height. The second panel is unplaced by the count cap, but the first panel still gets a 300px row and causes 200px of overflow in a 100px viewport.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: line
- cause: minimum track size includes children without reservations
- confidence: sure

## Grid collapse disables span resizing on unrelated open tracks
- where: src/layout/grid.ts:1083 (layoutGrid)
- scenario: In a three-column resizable grid, place an open panel at column zero and a collapsed empty container at column two. The open panel can expand into column one without touching the held track, but its span seam disappears because any held column suppresses all horizontal span seams.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts
- size: design
- cause: nonuniform collapse geometry disables resize for the whole axis
- confidence: sure

## Files read

src/layout/grid-room.ts
src/layout/grid.ts
<!-- done: 20 findings, files read: 2 -->
