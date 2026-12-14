## Minimum-height overflow discards rows that fit
- where: src/layout/grid.ts:714 (gridGeometry)
- scenario: Lay out three single-column children with 40px minimum height in a 100px container in unplaced mode → only one row survives, although two 50px rows fit. The divisor is the height of a single stretched row (100px), so the calculation gives one instead of two.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: computes fit from the one-row stretched height
- confidence: sure

## A span crossing the vertical overflow cutoff is rendered with inconsistent geometry
- where: src/layout/grid.ts:681 (gridGeometry)
- scenario: Give the only child a two-row span with fixed 60px rows in a 100px viewport using unplaced mode → it starts in the kept row, so its uniform rectangle still measures 120px even though the grid reports no overflow. With two explicit 60px row tracks instead, it draws at 60px while still holding a two-row reservation. The reservation and rectangle should agree on whether the span survives or is clipped.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: overflow filtering checks only the starting row
- confidence: sure

## Collapsed zero-width tracks intercept drops meant for the next track
- where: src/layout/grid.ts:921 (trackAt)
- scenario: Use three columns with a 10px gap. Put a zero-extent collapsed child at (1,0), open children at (0,0), (2,0) and (0,1), and drop onto the first 10px of empty cell (2,1) → hit testing returns (1,1) because it gives the preceding zero-width column its nominal gap even though layout gave it no gap.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: hit testing uses the nominal gap after a shut track
- confidence: sure

## A trailing zero-height row creates scroll overflow after collapsing
- where: src/layout/grid.ts:630 (heldAxis)
- scenario: Put one open child and then one zero-extent collapsed child in a single column with a 10px gap and a 100px viewport → the open row gets all 100px, but listedAxis still inserts a 10px gap before the trailing closed row and the grid reports 10px of overflow. A zero-height trailing row should take neither extent nor gap.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: subtracts the closed row from the gap budget but retains the gap before it
- confidence: sure

## Height overflow drops rows before giving collapsed rows back their space
- where: src/layout/grid.ts:715 (gridGeometry)
- scenario: Use one column, fixed 60px rows, unplaced mode and a 100px viewport. Place a zero-extent collapsed child in the first row and an open child in the second → the open child is discarded while calculating overflow against two 60px rows, and only afterward does the first row shrink to zero. The open child fits once the collapse policy is applied.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: overflow selection precedes track collapse
- confidence: sure

## A capacity-excluded child can force the entire visible grid to overflow
- where: src/layout/grid.ts:676 (gridGeometry)
- scenario: In a 200px-wide grid with one column, maxItems 1 and scroll overflow, place a child whose minimum width is 100px followed by a child whose minimum width is 400px → the second child is unplaced, but the first is drawn 400px wide with 200px of reported overflow. The excluded child has no cell to size.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: floors include children rejected by the tiling
- confidence: sure

## Capacity rejects a drop because a celled span is counted past the grid edge
- where: src/layout/grid.ts:327 (fitsCapacity)
- scenario: In a two-column, one-row grid, put a widget at (1,0) with a requested two-column span. Layout cuts it to one column. Drag a one-cell widget from another container onto empty cell (0,0) → acceptance counts three cells and refuses a drop that fits without displacing either widget.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: area check ignores the explicit cell origin
- confidence: sure

## Config validation warns against the documented pair of grid caps
- where: src/layout/grid.ts:1167 (gridStrategy configConflicts)
- scenario: Configure maxCols 4 and maxRows 3 together → the strategy checker reports that the two are mutually exclusive, but the grid intentionally applies them together and exposes the paired-cap behavior. Only maxItems conflicts with each dimension cap.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: groups three keys under pairwise exclusivity
- confidence: sure

## Fit orientation sizes columns for items already excluded by maxItems
- where: src/layout/grid.ts:302 (resolveDims)
- scenario: Lay out 25 unit items in a 400px square with orientation fit and maxItems 4 → the fit pass selects five columns and the four survivors sit in a row of 80×400px cells. Fitting the four eligible items gives a 2×2 tiling with 200×200px cells.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fit scores the input count before the item cap
- confidence: sure

## Home and End move a grid span by one cell instead of reaching the boundary
- where: src/layout/grid.ts:1253 (dispatchAffordance)
- scenario: Focus the span seam of the only child in a four-column grid with 100px tracks and press End from a span of one → AffordanceHandle sends a delta of three cells, which grid divides by the pixel stride and promotes to one, leaving span two. Home from span four likewise stops at three.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: interprets the keyboard's cell delta as pixels
- confidence: sure

## A span seam can replace a placed sibling with one that was unplaced
- where: src/layout/grid.ts:1074 (layoutGrid)
- scenario: In a three-column, one-row resizable grid, order A (one cell), B (two cells), C (one cell). A and B are visible. A's resize ceiling permits two columns because the probe still places two items, but committing it unplaces B and brings in C. The seam should preserve the siblings that were placed before resizing.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: design
- cause: resize probes preserve a count instead of the placed siblings
- confidence: sure

## A resize ceiling ignores rows lost to pixel overflow
- where: src/layout/grid.ts:1074 (layoutGrid)
- scenario: Place two single-cell children in one column with fixed 50px row heights, unplaced overflow, a 100px viewport and resizable enabled. The first child's vertical seam allows span two because the count-based probe can add a third row, but the commit pushes the second child to row three and gridGeometry discards it.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: design
- cause: resize probes do not model the viewport cutoff
- confidence: sure

## A sparse celled grid stops widening before a flowed span can fit
- where: src/layout/grid.ts:404 (resolveTiling)
- scenario: Set rows to 1 with no column cap. Put one-cell children at columns 4 and 9, and add a flowed child six columns wide → the initial grid is ten columns wide with no six-cell free run, and the summed-span ceiling is at most ten so the grid never grows. It could place the flowed child at columns 10–15 by growing, as the uncapped-width layout promises.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: width search bound ignores offsets of explicit reservations
- confidence: sure

## A later pinned child wins a contested explicit cell
- where: src/layout/grid.ts:393 (resolveTiling)
- scenario: Put A before B in childOrder, give both cell (0,0), and pin B to its existing order slot → the pin-first survival pass reserves B and removes A. The explicit cell contract gives the contested cell to the earlier child in childOrder. The second pass cannot restore A because it only sees survivors.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pin-based capacity ordering also decides explicit cell collisions
- confidence: sure

## Share seams can grow the total width of the pair they resize
- where: src/layout/grid.ts:830 (seamAt)
- scenario: Use two equal share columns in a 100px grid with scroll overflow and 40px minimum widths. Drag their seam from 50px to 80px → it writes shares for 80px and 20px, then layout floors the second track at 40px and reports 20px of overflow. The seam is a trade between the two widths and should stop when the right column reaches its effective 40px floor.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: seam range uses the 8px gesture minimum instead of the track sizing floor
- confidence: sure

## An end-aligned pixel seam can stay fixed as a drag repeatedly changes the track
- where: src/layout/grid.ts:1004 (draggedTracks)
- scenario: Use two 100px pixel columns with justify end in a 400px viewport. Drag the first seam right from x=300 to x=320 → the first track becomes 120px but the grid shifts its start left 20px, keeping that seam at x=300. The next pointermove keeps adding the unapplied displacement. The emitted seam needs to have a reachable position under its alignment, or be absent when that position cannot change.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: maps pointer displacement to track size without accounting for alignment
- confidence: sure

## A pixel seam resizes share columns whose children are resize-locked
- where: src/layout/grid.ts:951 (trackSeams)
- scenario: Put two children in columns sized 100px and one share, and lock only the share-column child against resize. Drag the pixel seam to 150px → its affects list includes only the pixel-column child, so ContainerHost lets the drag through and the locked child loses 50px of width. The lock check needs the other tracks whose sizes the seam actually changes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: pixel seam affects omits redistributing share tracks
- confidence: sure

## A sticky cell spanning multiple rows can overlap the following sticky row
- where: src/layout/grid.ts:888 (stickCells)
- scenario: Use 50px rows, a sticky heading spanning rows zero and one, and another sticky heading in row two in the same column. When both stick, the outer heading occupies 100px while the later heading starts at inset 50px. The headings should stack without overlap.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: sticky track collection records the start row but omits the rest of the span
- confidence: sure

## A sticky cell's span seam scrolls away from the cell it resizes
- where: src/layout/grid.ts:905 (stickCells)
- scenario: In a scrollable grid with fixed uniform row heights and resizable enabled, make a heading sticky on y and give it an available span-resize seam. Scroll vertically past the heading's original position → the heading sticks, but its per-item seam stays at its original coordinates because only track seams receive sticky insets.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: sticky affordance projection handles only track IDs
- confidence: sure

## An accepted cross-grid drop previews the incoming panel at a different span
- where: src/layout/grid.ts:1178 (gridStrategy getDropPreview)
- scenario: Drag a two-column widget from one grid onto empty cell (0,0) of a three-column grid. The cross-parent preview synthesizes an item with only its ID, and the cell projection adds only the destination cell, so the preview shows a one-column widget. The committed move preserves span and fills two columns.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/layout-types.ts, src/layout/preview-items.ts
- size: design
- cause: fast drop preview receives no incoming item placement
- confidence: sure

## The grid preview rejects allowed reorders in an already over-capacity grid
- where: src/layout/grid.ts:1185 (gridStrategy getDropPreview)
- scenario: Give a grid three visible children, then set maxItems to two and start moving either of the drawn children within that grid. DragEngine deliberately skips capacity checks for a same-parent reorder and commits it. The fast grid preview nevertheless rejects it because the projected list still has three children, so the preview never shows the reorder.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: applies incoming capacity checks to same-parent previews
- confidence: sure

## Resize reach scans every cell of a sparse grid's configured capacity
- where: src/layout/grid-room.ts:38 (gridRoom)
- scenario: Use a spreadsheet-style resizable grid with 26 columns, a 10,000-row cap, and a few dozen populated cells near the top. Each item whose reach needs the room bound builds it by visiting all 260,000 coordinates and allocating a separate run array for every row, even where the entire region is empty. Reach is rebuilt across panes during layout and again during affordance dispatch, tying drag latency to the configured empty tail.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts, src/layout/cell-packer.ts
- size: design
- cause: dense capacity traversal for sparse occupancy
- confidence: likely

## A celled drop can hide the moving widget when its span hits a neighbor
- where: src/layout/grid.ts:1202 (gridStrategy cellAt)
- scenario: In a three-column grid with cell dropping enabled, put A at (2,0), then put a two-column widget B at (0,0). Drag B onto (1,0) → cellAt treats B's old footprint as free and returns the cell because A does not cover that coordinate. The same-parent commit preserves order and writes the new cell, where B's second column collides with A, so B disappears into unplaced. A cell intent should require room for the widget's destination span.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: tests only the destination origin for occupancy
- confidence: sure

## A spanning collapsed child is taller or wider than its requested rail
- where: src/layout/grid.ts:610 (heldTracks)
- scenario: In a three-column grid with a 10px gap, put an open child in column zero and a collapsed child spanning the other two columns with extent 24px. Its tracks each get 12px, then its rectangle includes the 10px interior gap and draws a 34px rail. The collapse result specified 24px for the whole child.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: splits the full extent among tracks before adding interior gaps
- confidence: sure

## Collapsing one column removes span seams from unrelated columns

- where: src/layout/grid.ts:1083 (layoutGrid)
- scenario: In a four-column grid with fixed cell widths and resizable enabled, place a zero-extent collapsed child in column zero and an open two-column child at column two. The open child can shrink without touching the collapsed column, but its span seam disappears because an axis with any held track suppresses every span seam.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: disables span resizing for the entire axis when any track is held
- confidence: sure

## Files read

src/layout/grid-room.ts
src/layout/grid.ts

<!-- done: 25 findings, files read: 2 -->
