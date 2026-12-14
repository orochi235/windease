## A pocket search can stall layout with hundreds of obstacles
- where: src/layout/empty-rect.ts:59 (largestEmptyRect)
- scenario: Pack hundreds of differently sized cards with a pocket for smaller cards. Distinct obstacle edges in both axes give the search quadratically many cells. A tall obstacle is checked against every column in every row it crosses, and each free column independently scans its entire horizontal reach in the histogram pass. With many distinct edges and broad free runs this takes cubic time in a synchronous layout, despite the promised quadratic sweep.
- evidence: read
- severity: medium
- fix: src/layout/empty-rect.ts
- size: function
- cause: repeated obstacle scans and histogram expansion
- confidence: sure

## Growing a grid item can make the resized item disappear
- where: src/layout/grid-reach.ts:228 (spanReacher)
- scenario: In a fixed 3-column, 1-row grid, reserve column 2 for an explicit 1×1 item, followed by flowing A at 1×1 and B at 2×1. The baseline places the explicit item and A. When probing A, B alone fits alongside the explicit item, so restFits returns true and reach advertises width 3. Resizing A to that width withholds A and places B in its place. The handle should only offer widths at which A remains placed.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: function
- cause: accepting a probe that omits the resized item
- confidence: sure

## A grid resize can evict a visible sibling by admitting a different hidden sibling
- where: src/layout/grid-reach.ts:138 (spanReacher)
- scenario: In a 3×2 capped grid, flow A at 1×1, B at 2×2, then C at 1×2. A and B fit initially. Growing A to width 2 makes B unplaced but admits C in the last column. The count stays two, so the resize ceiling allows eviction even though the promise is to keep already placed siblings visible. Compact reach uses the same count-only criterion.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: design
- cause: comparing placement counts instead of item identities
- confidence: sure

## An in-place grid drop previews a different collision winner from the committed layout
- where: src/layout/grid-drop.ts:18 (projectGridDrop)
- scenario: In a fixed four-column grid, A is first in childOrder at column 0 with a two-column span, and B is next at column 2. Drag A onto column 1 of its own footprint. The target-cell test ignores A and permits column 1. The preview appends A, lets B reserve column 2 first, and withholds A. The same-parent cell drop only patches A's cell, preserving childOrder, so the committed layout instead places A and withholds B.
- evidence: read
- severity: medium
- fix: src/layout/grid-drop.ts, src/dnd/DragEngine.ts
- size: function
- cause: preview reorders a same-parent cell move
- confidence: sure

## A tall window's grid seam jumps when the user tries to shrink it by one row
- where: src/layout/grid-reach.ts:52 (spanReacher)
- scenario: Render a lone item with span.rows of 4 in an uncapped resizable grid. The layout places all four rows, but the seam reports a maximum of 1 because there is one item. Press the decrement arrow once and the dispatch clamp changes the span from 4 to 1 rather than 3. The corresponding uncapped path with explicit cells has the same item-count ceiling.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts
- size: function
- cause: row ceiling ignores current span
- confidence: sure

## Removed floating children leave their positions in container state
- where: src/layout/floating.ts:446 (floatingStrategy.reduce)
- scenario: Keep a floating container mounted while repeatedly opening, dragging, and unregistering panels with unique IDs. Each drag adds an entry to state.at. Unregistering and ordinary moves never invoke the float release hook, so the map and serialized container state grow for the container's lifetime. Registering a new panel with a reused ID picks up the old panel's position.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/container-host.ts
- size: design
- cause: drag state is only cleared by explicit docking
- confidence: sure

## A filled floating item loses its original grab point during a drag
- where: src/layout/floating.ts:213 (dragFill)
- scenario: Grab a 200px-wide filled pane 20px from its left side. Its free width is 100px. Drag right in several events, moving through the filled pane and then out into a gap. Every event recomputes the grab fraction from the previous pointer position in the stationary pane. Leaving near the right edge therefore puts the pointer near the right edge of the free item instead of maintaining the original 10px grab offset.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: grab fraction is recomputed from a stationary fill rect
- confidence: sure

## Turning off fill snapping leaves a panel filled
- where: src/layout/floating.ts:322 (floatingStrategy.compose)
- scenario: Enable snapToPanes and use snap: 'fill', then drag a panel into a pane. Switch snap to 'corner' while keeping snapToPanes on. The layout still passes the pane map and rectOf still reads the saved fill id, so the panel keeps the pane's size until the next move instead of returning to corner mode at its own size.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: saved fill is used independently of the selected snap mode
- confidence: sure

## Floating drops the live pointer before calling its inner layout
- where: src/layout/floating.ts:310 (floatingStrategy.compose)
- scenario: Wrap a strip with the hover-driven swell warp and use that as the inner strategy of floatingStrategy. Set the layout pointer through ContainerHost. The strip responds to pointer motion without the floating wrapper, but the floating wrapper drops pointer from the inner input so its tiled strip never swells.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: line
- cause: missing pointer forwarding
- confidence: sure

## Compact grids can leave an open slot below maxItems
- where: src/layout/grid-cells.ts:124 (compactCells)
- scenario: Use compact: 'up', rows: 1, maxItems: 2, and fixed cell widths in a viewport that fits two columns. A and B both state column 0; C states column 1. The candidate list stops at A and B. A lands, B cannot fit below it, and C is never considered, so the grid places one item even though C fits and the item cap permits it.
- evidence: read
- severity: medium
- fix: src/layout/grid-cells.ts
- size: function
- cause: applying the item cap before testing successful reservations
- confidence: sure

## The grid resize calculation can withhold a seam from the pinned collision winner
- where: src/layout/grid-reach.ts:63 (spanReacher)
- scenario: In a two-column grid, put unpinned A earlier in childOrder than pinned B and give both the same explicit cell at column 0. Layout's pin-first capacity pass places B. The reach calculation instead reserves A's block in raw childOrder and treats B as refused. B gets no horizontal seam although column 1 is empty and B can grow into it in the actual layout.
- evidence: read
- severity: medium
- fix: src/layout/grid-reach.ts, src/layout/grid.ts
- size: function
- cause: resize probes omit the layout's pin priority
- confidence: sure

## A rejected wrapped grid preview can replace the incumbent with the dragged item
- where: src/layout/forward.ts:230 (forwardPreview)
- scenario: Ask a floating-wrapped grid with maxItems: 1 to preview inserting an external child at index 0 when its one tile is already occupied. The wrapper splices the newcomer into the list before calling the grid's fast path. The grid rejects the insertion and lays out the current list it was given, which now puts the newcomer first and withholds the incumbent. The same rejected preview on the bare grid shows the incumbent.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: function
- cause: forwarding prospective items where the hook expects current children
- confidence: sure

## Tiled windows can cover the floating layer
- where: src/layout/floating.ts:336 (floatingStrategy.compose)
- scenario: Wrap desktopStrategy and overlap a floating panel with its second ordinary desktop window. The inner window keeps z = 2 and the floating panel gets z = 1, so the desktop window is drawn above the floating panel. Floating should sit over the placements from its inner strategy.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts
- size: function
- cause: fixed floating z ignores the inner strategy's z range
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/grid-cells.ts
src/layout/grid-drop.ts
src/layout/grid-reach.ts

<!-- done: 13 findings, files read: 6 -->
