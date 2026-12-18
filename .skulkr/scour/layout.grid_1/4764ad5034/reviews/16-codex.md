## Non-compact admission scans pairs of explicit spans on pointer moves
- where: src/layout/grid/dims.ts:114 (requestedArea)
- scenario: Hover a bounded dashboard containing N non-overlapping explicitly positioned two-column panels and enough room for the arrival. Each panel scans every preceding span before adding its own reservation, so one canAccept call does quadratic work. The pointermove contract requires O(items).
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pairwise collision checks in the hover admission path
- confidence: sure

## Compact admission sorts residents and walks the full width of their spans on pointer moves
- where: src/layout/grid/cells.ts:250 (fitsCompactArrival)
- scenario: Drag onto a bounded compact dashboard with explicitly celled residents in arbitrary row order. Each admission sorts the residents and walks every covered column of their spans, so its cost can grow faster than item count even without anchor references. With displacement anchors, ordering also performs repeated linear searches and array splices.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: design
- cause: exact skyline ordering and span traversal in hover admission
- confidence: sure

## Compact admission charges space for an earlier flowing pane that cannot fit
- where: src/layout/grid/cells.ts:265 (fitsCompactArrival)
- scenario: In a compact grid with cols: 3 and maxRows: 2, reserve the middle column with an explicit two-row panel. An existing flowing 2×2 panel fits the four free cells by area but cannot occupy either one-column strip. Layout skips it and can place a flowing one-cell arrival. Admission instead subtracts all four cells for the impossible 2×2 panel and rejects the arrival.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: design
- cause: free area treated as successful placement of earlier flow items
- confidence: sure

## A sparse overlapping grid trims its row prefix one row at a time
- where: src/layout/grid/geometry.ts:207 (gridGeometry)
- scenario: Give a one-column grid tracked 24px rows, a fixed fallback row height of 24px, gap: -4, overflowMode: 'unplaced', a 240px viewport, and an explicit pane at row 10000, as in the existing sparse-grid scenario with a signed gap added. Culling measures every prefix from 10000 down to the visible rows. Every measurement builds the track geometry and scans the prefix bounds, so removing one distant pane takes quadratic work in its row index.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebuilding all overlapping prefix geometry for each decremented row
- confidence: sure

## Fractional fixed widths can lose the last exactly fitting column
- where: src/layout/grid/dims.ts:44 (fitCols)
- scenario: In an 80.07px-wide grid with cell.w: 26.69, no explicit cols, and three children, all three cells fit across. The quotient rounds to 2.9999999999999996 before Math.floor, so the last child wraps. The same dimensions are already covered for fixed row heights by the fractional viewport-edge test.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flooring a fractional fit without the grid's pixel tolerance
- confidence: sure

## Exact-fit center and end alignment leave overlapping tracks outside the viewport
- where: src/layout/grid/geometry.ts:64 (alignment)
- scenario: Two occupied pixel columns sized 30 and 100 with gap: -60 occupy the interval -30 through 70. In a 100px viewport with justify: 'center' or 'end', the occupied interval fits exactly and should translate to 0 through 100. The zero-leftover branch leaves it at -30 through 70 and layout reports 30px of leading overflow.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: suppressing the origin correction when leftover equals zero
- confidence: sure

## Height culling drops overlapping rows that would fit after alignment
- where: src/layout/grid/geometry.ts:189 (gridGeometry)
- scenario: Put two panes in one column with tracks.rows: [30, 100], gap: -60, align: 'center', overflowMode: 'unplaced', and a 120px viewport. The unaligned rows cover -30 through 70. Centering the 100px occupied interval would put it at 10 through 110, but rowsFit tests the unaligned origin and removes the second pane before centering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: testing unaligned geometry for pixel capacity
- confidence: sure

## Fixed-width grid admission treats a physically bounded grid as unbounded
- where: src/layout/grid/dims.ts:263 (fitsCapacity)
- scenario: A 100px-wide grid has cell.w: 100, maxRows: 1, no cols or maxCols, and one visible child. An ordinary insert drop after that child passes canAccept because the configured column limit is undefined. Layout derives one column from the viewport and reports the newly committed child as unplaced. The same grid with an explicit cols: 1 rejects the drop.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts, src/layout-types.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: admission never receives the viewport used to derive the column cap
- confidence: sure

## Files read

src/layout/grid/axis.ts
src/layout/grid/cells.ts
src/layout/grid/config.ts
src/layout/grid/dims.ts
src/layout/grid/drop.ts
src/layout/grid/geometry.ts
src/layout/grid/index.ts
src/layout/grid/layout.ts
<!-- done: 8 findings, files read: 8 -->
