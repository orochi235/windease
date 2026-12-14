## Largest-empty-rectangle search takes cubic time on staggered obstacles
- where: src/layout/empty-rect.ts:52 (largestEmptyRect)
- scenario: Lay out hundreds of packed panes with distinct edges and fill the remaining space. Both coordinate axes can have O(n) boundaries. The occupancy pass checks O(n) blocks per row and can touch O(n) columns per block, and the histogram pass scans left and right independently from each free column. For example, staggered obstacles in a narrow left-hand band leave a wide free corridor at every row. The fill search can take cubic time on repeated layouts, violating its documented quadratic bound.
- evidence: read
- severity: medium
- fix: src/layout/empty-rect.ts
- size: function
- cause: repeated occupancy and histogram scans
- confidence: sure

## Floating wrapper drops the hover point before laying out its inner strategy
- where: src/layout/floating.ts:301 (compose)
- scenario: Wrap a strip using warp's swell pass in floatingStrategy and move the pointer over a tiled child. ContainerHost supplies the hover point, but compose passes no pointer to warp, so swell stays inactive. The wrapped strip should still respond to hover.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: line
- cause: omitted pointer in inner layout input
- confidence: sure

## A float dragged over an empty inner grid cell is also projected into the grid
- where: src/layout/floating.ts:317 (compose)
- scenario: Enable cell drops and reorder for floatingStrategy(gridStrategy). Drag an existing floating child over an empty grid cell. Compose excludes the child from the grid's items but passes its cell preview through, so projectGridDrop fabricates a tiled ghost with the same ID. The float overwrites the ghost's rect in the merged map, but the inner layout has already counted and reserved a cell for it. On commit the child stays floating, and the real grid ignores the cell.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: forwarded preview for an outer-owned item
- confidence: sure

## Corner mode can keep a float filling its previous zone
- where: src/layout/floating.ts:323 (compose)
- scenario: Fill a pane with snap set to fill and snapToPanes enabled. Change snap to corner while leaving snapToPanes enabled. Compose still gives rectOf the panes map and rectOf still uses the saved fill ID, so the float remains stretched to the pane until it is dragged. The corner mode should draw it at its own size.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: saved fill applied without checking active snap mode
- confidence: sure

## Floating strategy documentation puts the floating flag in the wrong bag
- where: src/layout/floating.ts:272 (floatingStrategy)
- scenario: Follow the strategy's API comment and set node meta.floating to true on a child of floatingStrategy(gridStrategy). isFloating reads membership placement, so the grid tiles the child and the floating drag affordance never appears.
- evidence: read
- severity: low
- fix: src/layout/floating.ts
- size: line
- cause: pre-placement API comment
- confidence: sure

## Forwarded dispatch reads the outermost state at every nesting level
- where: src/layout/forward.ts:120 (forwardInner)
- scenario: Put warp(gridStrategy, passes) inside floatingStrategy and use a pass whose inverse reads the strategy state. On a grid resize, the second forwarding layer reads the store again and hands the pass the floating wrapper's { at, inner } object as grid state. A nested wrapper's event, item and affordance transforms should see the state belonging to that wrapper, as its reduce and cellAt transforms do.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/container-host.ts
- size: design
- cause: dispatch context does not carry projected state
- confidence: sure

## Compact grids can leave available capacity empty after a collision
- where: src/layout/grid-cells.ts:124 (compactCells)
- scenario: In a 2-column, 1-row compact grid with maxItems 2, add one-cell children A and B at (0,0), then C at (1,0). The collection cap discards C before packing. A lands and B cannot move down, leaving C unplaced and (1,0) empty. The cap should count landed children, allowing A and C to fit.
- evidence: read
- severity: medium
- fix: src/layout/grid-cells.ts
- size: function
- cause: candidate count used as successful placement count
- confidence: sure

## Same-grid cell preview changes the compacting tie-break order
- where: src/layout/grid-drop.ts:16 (projectGridDrop)
- scenario: In a 2-by-2 compact grid, put S first at (1,0) and E second with a stated cell of (0,1). E compacts to (0,0), so (0,1) is an available drop cell. Preview dragging S there: projectGridDrop puts S after E and E wins the tie, placing S on row 1. The same-parent commit only patches S's cell and keeps S first, so S wins and lands on row 0 instead.
- evidence: read
- severity: medium
- fix: src/layout/grid.ts, src/dnd/DragEngine.ts
- size: function
- cause: preview appends an existing child whose commit retains order
- confidence: sure

## A later celled sibling can block growth it loses to in the actual grid
- where: src/layout/grid-reach.ts:112 (spanReacher)
- scenario: In a 4-column, 1-row grid, A comes first at (0,0) with width two and B comes second at (1,0). A is placed and B is already unplaced. Reach removes A, lets B reserve column 1, then tests A against B and advertises a maximum width of one. The actual reservation order lets A grow to four with the same sibling still unplaced. Even a resize toward three can shrink A to one.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: function
- cause: probes reserve later cells before the resized item
- confidence: sure

## A flowed item's resize ceiling can make the item disappear
- where: src/layout/grid-reach.ts:228 (spanReacher)
- scenario: In a 4-column, 1-row grid reserve column 2 for a celled child. Flow A (width one), B (width two), then C (width one). A and C fit, B does not. A fits at width two but cannot fit anywhere at width three or four. Without A, B and C fit, so restFits returns true and reach offers width four. Growing A to that advertised maximum makes A disappear even though the placed count stays the same.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: function
- cause: unchanged placement count accepted when the resized item is unplaced
- confidence: sure

## Uncapped flowed items can have a resize maximum below their current span
- where: src/layout/grid-reach.ts:52 (spanReacher)
- scenario: Put one flowed child with a five-row span in a resizable grid with fixed columns and no row cap. Layout places all five rows but advertises valueMax 1 on its vertical handle. A one-row keyboard shrink from five is clamped straight to one, and intermediate spans are unreachable through the handle. The compact path already keeps its uncapped ceiling at least as large as the current span.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: function
- cause: uncapped reach bounded by item count alone
- confidence: sure

## A span resize can replace a visible sibling with a previously withheld sibling
- where: src/layout/grid-reach.ts:134 (probeReach)
- scenario: In a 4-column, 1-row grid, flow A at width one, B at width three and C at width one. Initially A and B fit. Growing A to two makes B unplaced and admits C, leaving the count at two. The probe allows the growth even though B was pushed out. The sibling-preserving ceiling is one.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: design
- cause: probes compare placement counts without checking baseline sibling IDs
- confidence: sure

## Ordinary removal retains floating coordinates indefinitely
- where: src/layout/floating.ts:455 (float.release)
- scenario: Repeatedly open a floating panel with a fresh ID, drag it, and close or unregister it while its container stays mounted. Each drag persists an entry in state.at. The only deletion path is release on docking, so ordinary close accumulates a permanent entry per ID and subsequent drags copy all of them. Reusing an ID can also resurrect the previous panel's location.
- evidence: read
- severity: medium
- fix: src/container-host.ts, src/store.ts
- size: design
- cause: position cleanup only wired to docking
- confidence: sure

## Inner placements can draw above the floating layer
- where: src/layout/floating.ts:183 (rectOf)
- scenario: Wrap desktopStrategy with floatingStrategy and overlap a floating panel with the second ordinary desktop window. The inner desktop keeps z 2 for that window and rectOf gives the float z 1, so the desktop window covers the float despite floating's above-inner layering contract. With enough windows even an outer layer-top float can be covered.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: floating z range independent of inner placement ranks
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/grid-cells.ts
src/layout/grid-drop.ts
src/layout/grid-reach.ts

<!-- done: 13 findings, files read: 6 -->
