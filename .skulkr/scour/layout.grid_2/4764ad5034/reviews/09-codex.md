## Column-flow panes cannot grow into an empty column under compaction
- where: src/layout/grid/resize.ts:84 (spanLimits)
- scenario: In a resizable compact 2-column, 3-row grid with column flow, reserve rows 0–1 of column 0 with an explicit pane and add a flowing 1×1 pane. The flowing pane lands at (0, 2). Raising its row span to 2 would place it at (1, 0) and keep both panes visible, but the limit is computed as 3 minus its current row, so there is no vertical resize handle.
- evidence: read
- severity: medium
- size: function
- cause: current row treated as a fixed origin for flowing items
- confidence: sure

## A culled tall pane prevents a visible pane from growing into space it could use
- where: src/layout/grid/resize.ts:84 (spanLimits)
- scenario: In a one-column, 100px-tall resizable grid with `overflowMode: 'unplaced'`, flow A with a 20px minimum height and B with a 100px minimum. The two-row layout fails and only row 0 survives. Giving A two rows would move B to row 2, let the two-row prefix fit with A's floor alone, and preserve A. The current one-row pixel cutoff prevents any such probe, so A gets no vertical resize handle.
- evidence: read
- severity: medium
- size: function
- cause: current pixel cutoff used as a bound on a changed packing
- confidence: sure

## An unreachable intermediate span traps single-step keyboard resizing
- where: src/layout/grid/resize.ts:161 (dispatchGrid)
- scenario: Use 3 columns and 4 capped rows, with explicit blockers at (2, 0), (0, 1), (2, 1), and a full-width blocker on row 2. Flow A at 1×1, then B at 1×2. A fits at span 1 with B in column 1, and at span 3 on row 3 with B still in column 1. At span 2 A blocks B. The handle advertises a maximum of 3 and End can reach it, but each Right Arrow at span 1 tests span 2 and falls back to 1. A step in the available direction should reach the next legal span.
- evidence: read
- severity: medium
- size: function
- cause: keyboard steps backtrack toward the current span across reach holes
- confidence: sure

## A span drag reverses itself after the pane reflows to a new row
- where: src/layout/grid/resize.ts:148 (dispatchGrid)
- scenario: Use two columns, three capped rows and 100px fixed row heights. Reserve (0, 0) and (1, 1), then flow a one-cell pane. Its bottom handle starts at y=100 in (1, 0). Drag to y=160 and the pane becomes two rows high, moving to (0, 1). The next move to y=161 measures from its new y=100 origin, rounds to one row, and sends it back to (1, 0). Continuing the same drag oscillates between the two sizes.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/layout-types.ts
- size: design
- cause: each pointer event reanchors the gesture to the repacked cell
- confidence: sure

## A center-aligned share seam moves only half as far as the pointer
- where: src/layout/grid/seams.ts:278 (draggedTracks)
- scenario: Put one pane in the first of two equal share columns in a 300px grid with `justify: 'center'`. The visible pane starts at x=75 and its seam is at x=225. Drag the seam to x=245 and the first track grows from 150px to 170px. The leading inset falls to 65px, so the seam stops at x=235 even though a 190px track could put it at the pointer.
- evidence: read
- severity: medium
- size: function
- cause: share drags assume a fixed alignment gap
- confidence: sure

## Share seams can resize locked panes outside the edited pair
- where: src/layout/grid/seams.ts:184 (trackSeams)
- scenario: Use four equal shares in a 400px grid with `justify: 'evenly'`. A resize-locked pane spans the first two columns and another pane occupies the third. The seam between columns 3 and 4 omits the locked pane from `affects`. Growing column 3 by 20px reduces the distributed gap from 25px to 20px and shrinks the locked pane from 225px to 220px, although its resize lock should block the gesture.
- evidence: read
- severity: medium
- size: function
- cause: gap-change participants are tracked only for pixel seams
- confidence: sure

## Share seams remain focusable when both tracks are already at their floor
- where: src/layout/grid/seams.ts:115 (seamAt)
- scenario: In a scroll grid with two share tracks, two panes with 80px minimum widths and a 160px viewport, both tracks are 80px. The seam is emitted with minimum, maximum and current value all equal to 80. It can take focus and receive drags, but neither track can change size. The grid should omit a separator with zero travel.
- evidence: read
- severity: low
- size: line
- cause: share seam creation keeps zero-width travel intervals
- confidence: sure

## A cell drop can target a space hidden by a sticky heading
- where: src/layout/grid/strategy.ts:107 (cellAt)
- scenario: Put a sticky heading at (0, 0) and a body pane at (1, 3) in a two-column, fixed-row-height scrolling grid configured for cell drops. Scroll down one row and point over the visible heading. The React adapter supplies the scrolled content point, so the hit test finds the empty cell (0, 1) now beneath the heading and selects it. An occupied heading should receive the same occupied-cell treatment while stuck as it does before scrolling.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/container-host/strategy-calls.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: cell hit testing uses unscrolled occupancy only
- confidence: sure

## An incoming pane can be accepted for a cell where it immediately goes unplaced
- where: src/layout/grid/strategy.ts:170 (cellAt)
- scenario: In a 100px-tall, two-column grid with `overflowMode: 'unplaced'` and cell drops enabled, leave column 1 empty beside an ordinary pane. Drag in a pane whose minimum height is 120px. The hit test accepts (1, 0), and the count check accepts the drop. The new floor makes row 0 fail the height check, so the incoming pane and its neighbor both disappear. As in the compact path, the cell hit test should reject a target where the arrival cannot land.
- evidence: read
- severity: medium
- size: function
- cause: pixel-fit trial skips ordinary uniform cell drops
- confidence: sure

## Compact grids can give the last capacity slot to an unpinned pane
- where: src/layout/grid/tiling.ts:73 (resolveTiling)
- scenario: Configure `compact: 'up', cols: 2, maxItems: 1` with one unpinned explicitly celled pane and one pinned flowing pane. The compact reservation fills the cap with the explicitly celled pane before attempting flow. The only slot should go to the pinned pane, as it does when compaction is disabled.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: compact reservation exhausts the count budget before pinned flow
- confidence: sure

## The two preview paths disagree on an over-capacity same-grid cell drop
- where: src/layout/grid/strategy.ts:94 (gridStrategy.layout)
- scenario: Use a two-column grid capped at one row, with a celled pane at (0, 0) and a flowing two-column pane. Preview moving the celled pane to (1, 0) with `reorder: true`. The fast hook refuses the preview because the requested area is three cells and leaves the celled pane at (0, 0). The canonical layout skips the capacity check and shows the pane at (1, 0) as an accepted preview. The callers of both entry points should see the same rejection and original pane position.
- evidence: read
- severity: low
- size: function
- cause: canonical preview exempts cell reorders from the capacity check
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
