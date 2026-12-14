## Content-sized floating panels are refused by cross-container drop checks
- where: src/layout/floating.ts:470 (floatingStrategy.canAccept)
- scenario: A visible panel uses measured content sizing with no preferredSize and has placement.floating set. Drag it into a floating grid. DragEngine builds the prospective items with nodeToLayoutItem, which has no measurement, so usableSize rejects the panel before the destination can measure its content. The panel can render at a measured size in that same destination if moved there programmatically.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: admission requires a measurement absent from the acceptance input
- confidence: sure

## Fill snapping hit-tests sticky panes at their unscrolled positions
- where: src/layout/floating.ts:252 (dragFill)
- scenario: Put a sticky top row over a scrolling grid and scroll down by one row. Drag a free floating panel over the visible sticky header. paneAt tests the ordinary layout rectangles and can select the body row under the header instead. The resulting panel fills the body row even though the pointer is over the header that the host draws above it.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/layout-types.ts
- size: design
- cause: fill hit-testing ignores the scroll-adjusted sticky geometry
- confidence: sure

## Floating move handles enforce the resize lock instead of the move lock
- where: src/layout/floating.ts:428 (floatingStrategy)
- scenario: A floating panel with lock.move set still moves when its own handle is dragged or used with the arrow keys. A panel with only lock.resize set loses the same move handle, because the host treats every entry in affects as a resize dependency. The handle should follow the panel's move permission, as desktop's title-band drag does.
- evidence: read
- severity: medium
- fix: none beyond where
- size: function
- cause: the drag advertises a resize dependency and reduce omits the move guard
- confidence: sure

## Corners can be unreachable at the same position where they would render
- where: src/layout/floating.ts:557 (floatingStrategy.reduce)
- scenario: Use a 100 × 100 viewport, a 90 × 90 panel, inset 20, snapThreshold 5, and allow only top-left snapping. The anchored panel draws at (10, 10) after clamping. Once dragged away, it can never snap back, even at (10, 10), because the snap test measures against the unreachable (20, 20). A panel returned to the displayed snap origin should regain its anchor and follow later viewport resizes.
- evidence: read
- severity: medium
- fix: none beyond where
- size: function
- cause: snap detection and anchor rendering use different origins
- confidence: sure

## Compact grids can spend the last capacity slot before admitting a pin
- where: src/layout/grid/cells.ts:85 (reserveCells)
- scenario: Set cols: 2, maxItems: 1 and compact: 'up'. Give A an explicit cell at (0, 0) and pin flowing B. The compact branch packs A first and reaches maxItems before it considers B, even though column 1 has room. With compact off, the reservation pass holds the sole capacity slot for B. The pin should win the maxItems race in both modes.
- evidence: read
- severity: medium
- fix: none beyond where
- size: function
- cause: compact reservation bypasses the pin capacity budget
- confidence: sure

## Compact grid ties can drop the earlier child when the later child is pinned
- where: src/layout/grid/cells.ts:146 (compactCells)
- scenario: In a two-column compact grid capped at one row, A and B both declare cell (0, 0), with A earlier in childOrder and B pinned at its existing later index. The first pass sends the pin-priority array to compactCells, which puts B first and withholds A. The second pass only receives survivors, so it cannot restore the documented childOrder tiebreak even though B's pin never changed the order.
- evidence: read
- severity: medium
- fix: none beyond where
- size: function
- cause: the compact tiebreak uses capacity order
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/grid/cells.ts
src/layout/grid/drop.ts
src/layout/grid/reach.ts

<!-- done: 6 findings, files read: 6 -->
