## Compact grids let explicit cells take the capacity reserved for pins
- where: src/layout/grid-cells.ts:85 (reserveCells)
- scenario: Configure a compact grid with `cols: 2, maxItems: 1`, one pinned flow child and one unpinned child explicitly at (0,0). With compaction enabled the explicit child claims the only slot before the flow pass, and the pinned child is withheld. The pinned child should win the capacity limit as it does with compaction disabled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compaction bypasses pin-aware admission
- confidence: sure

## Explicit cells can strand a pinned span even when the pin fits by itself
- where: src/layout/grid-cells.ts:102 (reserveCells)
- scenario: In a grid capped at two columns and one row, put an unpinned explicit 1×1 item at (0,0) and add a pinned flowing child spanning both columns. The explicit cell is reserved first despite pin priority, leaving the pinned child unplaced. Reserving capacity for the pin must account for the actual cells its span needs.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pin priority reserves item count without reserving space for spans
- confidence: sure

## Forwarded previews reject children handled by floating itself
- where: src/layout/floating.ts:352 (floatingStrategy.compose)
- scenario: Preview an incoming child with `placement.floating: true` and a preferred size in `floatingStrategy(gridStrategy)`. The wrapper draws the child in the draft and withholds the preview from grid, then returns `accepted: false` because the ordinary inner layout did not set `isPreview`. The floating child belongs to the wrapper and can be accepted independently of the grid.
- evidence: read
- severity: medium
- fix: src/layout/forward.ts
- size: function
- cause: preview acceptance defaults to false when the child stays in the wrapper
- confidence: sure

## A grid resize can choose an intermediate span that evicts a sibling
- where: src/layout/grid-reach.ts:201 (spanReacher.probeReach)
- scenario: Use `cols: 3, maxRows: 3` with a fixed 1×1 tile at (0,1), then flow A (1×1), B (1×1), C (1×2), and D (2×1) in that order. A spanning three columns keeps every tile, so the reach is three. At two columns B goes to (2,0) and C to (1,1), leaving no horizontal pair for D. Increasing A by one keyboard step passes the ceiling check and withholds D, although the resize is meant to preserve existing placements.
- evidence: read
- severity: medium
- fix: src/layout/grid/resize.ts
- size: function
- cause: dispatch treats a nonmonotone reach as a continuous interval
- confidence: sure

## Rejected inner previews can change the outer layout
- where: src/layout/forward.ts:336 (forwardPreview)
- scenario: Preview an incoming child carrying `placement.page: 3` on page zero of `pageStrategy(gridStrategy)` with a page bar and an already full `inner.maxItems: 1`. The grid rejects the extra child and returns the incumbent placements. The wrapper still computes four pages, extra switchers and channels from the rejected draft. The rejected preview should retain the incumbent page chrome and channels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer composition retains the rejected draft items
- confidence: sure

## A top page bar shifts the drag point but leaves the layout pointer in the outer frame
- where: src/layout/forward.ts:121 (forwardInner)
- scenario: Put floating-over-swell tiles inside `pageStrategy` with a 40px top bar, use a vertical pointer-driven swell, and drag a floater with `snap: 'fill'`. The visible tiles swell around the pointer minus the bar, but the forwarded reducer receives the original `layoutPointer` and uses it to recompute snap targets. Near a tile boundary the hover and snap can select different panes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the gesture point is converted to inner coordinates
- confidence: sure

## Adding a floating child called constructor can produce invalid coordinates
- where: src/layout/floating.ts:381 (floatingStrategy.compose)
- scenario: Persist a floating container's state by dragging an existing child, then add a sized child using `asNodeId('constructor')`. `state.at[id]` resolves to the inherited Object constructor, so layout skips the default anchor and feeds undefined coordinates into the clamp. The newly added child should seed a normal position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: position lookup accepts inherited object properties
- confidence: sure

## A floating drop can be blocked by tiles whose capacity it never uses
- where: src/layout/floating.ts:429 (floatingStrategy)
- scenario: Mount `floatingStrategy(gridStrategy)` with `inner.maxItems: 1` and two tiled children declared by the host, so one is already unplaced. Drag a sized child marked `floating: true` from elsewhere. The forwarded acceptance check removes the floating source, then rejects because the two incumbent tiles exceed the cap. The incoming floater consumes no grid slot and should be accepted by the floating strategy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: floating sources still go through the inner capacity decision
- confidence: sure

## Floating ranks disagree with the documented z values
- where: src/layout/floating.ts:387 (floatingStrategy.compose)
- scenario: Lay out two normal floating children over a grid. Both have the documented normal layer, but the second reports `z: 2`, which the README describes as the start of the top layer. A custom host drawing the documented layers by numeric z will classify that normal child as top-layer. The concepts guide also gives normal floating children a different fixed z from the README.
- evidence: read
- severity: low
- fix: README.md, docs/concepts.md
- size: line
- cause: documentation still describes fixed ranks after ranks became per-child
- confidence: sure

## Nested config writes in one gesture can overwrite each other
- where: src/layout/forward.ts:182 (forwardInner.dispatchAffordance)
- scenario: Wrap a strategy with nested `inner` config. A custom affordance dispatch calls `store.updateContainerConfig(parentId, { gap: 8 })` and then `store.updateContainerConfig(parentId, { padding: 12 })`. Both writes merge against the same pre-dispatch options, so the second replaces the nested bag with the old gap. Both merge patches should survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the write proxy uses a captured config snapshot for every patch
- confidence: sure

## Reducers under perspective warp lose the geometry needed to invert their handles
- where: src/layout/forward.ts:145 (forwardInner.reduce)
- scenario: Use a perspective `tilt` pass over a floating strategy with fill snapping. The drag handle is projected using the affine transform of its displayed rectangle. Unlike dispatch forwarding, reducer forwarding never supplies the drawn affordance to the event transform. The inverse therefore uses the general perspective transform, so a pointer on the projected handle can resolve to the wrong local position and select the wrong fill target near a boundary.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts, src/layout-types.ts
- size: design
- cause: reduce forwarding omits the affordance and its projection frames
- confidence: sure

## A direct cell preview can discard the arriving child's span
- where: src/layout/grid-drop.ts:19 (projectGridDrop)
- scenario: Call the public grid layout with an empty incumbent list and a `preview` for cell (0,0) whose `insertItem` spans two columns, in a three-column grid. The no-ghost branch constructs a 1×1 placeholder and discards the provided span. The direct layout preview should place the same two-column item as the fast preview path.
- evidence: read
- severity: low
- fix: src/layout/grid/strategy.ts
- size: function
- cause: the missing-ghost fallback ignores the preview's incoming layout data
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/grid-cells.ts
src/layout/grid-drop.ts
src/layout/grid-reach.ts

<!-- done: 12 findings, files read: 6 -->
