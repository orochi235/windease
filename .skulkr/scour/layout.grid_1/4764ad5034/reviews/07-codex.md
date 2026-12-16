## Compact grids can spend maxItems slots ahead of a flowed pin
- where: src/layout/grid/cells.ts:102 (reserveCells)
- scenario: A compact grid with two columns and maxItems: 1 has an ordinary explicitly celled panel in column 0 and a pinned panel with no cell. Compact packing admits the ordinary panel first and the pin is unplaced even though it could use the open column or take the only item slot itself.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts
- size: function
- cause: compact pin priority only considers explicitly celled items
- confidence: sure

## A collapsed span can lose its requested extent when it equals the sum of its gaps
- where: src/layout/grid/axis.ts:131 (heldTracks)
- scenario: A collapsed panel spanning two columns is alone in those columns and requests a 12px rail in a grid with a 12px gap. The equality case puts 12px in the trailing track and shuts the preceding track, unlike a 13px rail which keeps the gap. With an overlapping collapsed single-column panel holding the preceding track at 5px on a different row, the gap reappears and the first rail becomes 29px, versus 17.5px with a 13px request.
- evidence: read
- severity: low
- fix: src/layout/grid/axis.ts
- size: design
- cause: a collapsed span’s gap suppression depends on other rails’ track maxima
- confidence: sure

## Overlapping row tracks hide vertical overflow and can escape the row cutoff
- where: src/layout/grid/geometry.ts:123 (gridGeometry)
- scenario: Two items in one column use row tracks [100, 30] and gap: -60 in an 80px viewport. The second row ends at 70px, but the first ends at 100px. Scroll mode omits the 20px overflow and unplaced mode keeps both rows. With align: 'end' the same endpoint calculation shifts the rows down by 10px and makes the clipping worse.
- evidence: read
- severity: medium
- fix: src/layout/grid/geometry.ts
- size: function
- cause: vertical extent uses the final row endpoint instead of the furthest occupied edge
- confidence: sure

## maxItems bypasses the grid's smaller bounded cell capacity
- where: src/layout/grid/dims.ts:188 (fitsCapacity)
- scenario: A one-row grid configured with tracks.cols: [100, 100], rows: 1, and maxItems: 5 already contains two one-cell panels. A third panel passes canAccept because three is below five, and the layout leaves one panel unplaced because the grid has just two cells. Both types of capacity should be enforced when both apply.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: line
- cause: the maxItems branch returns before checking the bounded cell area
- confidence: sure

## Compact displacement can land below the occupied cell the pointer selected
- where: src/layout/grid/cells.ts:180 (compactCells)
- scenario: In a one-column compact grid with drop.cell: 'displace', two panels both have stored row 0 and settle at visual rows 0 and 1. Dropping a third panel on visual row 1 assigns it stored row 1 and a higher drop priority. Both stored-row-0 panels still sort first, so the third lands in row 2 and never displaces the panel under the pointer.
- evidence: read
- severity: medium
- fix: src/layout/grid/cells.ts, src/layout/grid/strategy.ts
- size: design
- cause: drop priority breaks ties in stored rows while the pointer selects a visual row
- confidence: sure

## An already rejected explicit span can block a drop into a free cell
- where: src/layout/grid/dims.ts:96 (requestedArea)
- scenario: In a three-column grid capped at one row, the first panel claims columns 0 and 1. A second panel starts at column 1 and requests two columns, so packing already leaves it unplaced. An incoming one-cell panel would fit column 2, but canAccept counts both overlapping spans and rejects the new panel on an area of five against three.
- evidence: read
- severity: medium
- fix: src/layout/grid/dims.ts
- size: function
- cause: capacity deduplication recognizes only identical explicit origins
- confidence: sure

## A span can be narrower than an overlapping column it covers
- where: src/layout/grid/axis.ts:100 (listedAxis)
- scenario: One panel spans two pixel columns [100, 30] with gap: -60. The second column starts at 40px and ends at 70px, within the first column's 100px extent. The panel is drawn only 70px wide, so an 80px viewport also misses the overflow for the full span. The span should cover the full 100px extent of its columns.
- evidence: read
- severity: medium
- fix: src/layout/grid/axis.ts
- size: function
- cause: span length uses the last track's edge even when a preceding track extends further
- confidence: sure

## Invalid grid capacity configuration is accepted until the first child appears
- where: src/layout/grid/layout.ts:46 (layoutGrid)
- scenario: An empty grid configured with maxItems: 5 and maxRows: 2 renders without an error. Adding its first panel makes the same layout call throw invalid-grid-config. The documented mutually exclusive configuration should fail consistently regardless of whether the caller has populated the grid.
- evidence: read
- severity: low
- fix: src/layout/grid/layout.ts
- size: line
- cause: the empty-layout return skips dimension validation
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
