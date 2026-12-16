## Fill snapping hit-tests other sticky panes at their unscrolled positions
- where: src/layout/floating.ts:252 (dragFill)
- scenario: Wrap a scrolling grid with a sticky top row and use fill snapping. With the grid scrolled down, drag a free floating panel across the visible frozen heading. The hit test checks the heading's original row and can fill the body pane underneath it. Dragging directly from another zone has the same problem because the code shifts only the pane the window already fills.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/container-host/strategy-calls.ts, src/react/affordances.tsx
- size: design
- cause: hit test mixes drawn and unscrolled rects
- confidence: sure

## Dragging out of a fill zone below the fold can move the window offscreen
- where: src/layout/floating.ts:268 (dragFill)
- scenario: Put a 40px-high floating panel in a zone in a scrollable grid with a 200px viewport and scroll to y=300. Drag out of the zone into a gap at content y=350. The hit test sees the gap and releases the fill, but the new free rect is clamped to y=160 at most, placing it completely above the visible range instead of keeping the pointer's grip at y=350.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/container-host/strategy-calls.ts
- size: design
- cause: content-space position clamped to the origin-relative viewport
- confidence: sure

## Forwarded dispatch mixes filtered visible children with outer hidden slots
- where: src/layout/forward.ts:226 (forwardInner dispatchAffordance)
- scenario: Wrap a strategy that lays out reveal handles from HiddenItem.before in floatingStrategy. Use child order [floating panel, tiled panel A, hidden tile, tiled panel B]. Layout gives the inner strategy [A, B] with the hidden slot at 1. Clicking the handle gives inner dispatch [A, B] with the slot still at 2, so a handler that looks up the hidden tile by the visible slot of the rendered handle cannot find it. Hidden floating children also pass through dispatch even though layout excludes them.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout/desktop/strategy.ts, src/layout/page.ts
- size: design
- cause: dispatch forwards the outer hidden array unchanged
- confidence: sure

## A wrapped fast preview can put a hidden tile on the wrong side of its neighbor
- where: src/layout/forward.ts:392 (forwardPreview)
- scenario: Use floatingStrategy around a strategy that draws reveal handles from hidden slots and supplies a fast preview, with order [tiled A, hidden tile H, tiled B]. Preview a sized floating arrival at index 0. The wrapper receives draft visible order [arrival, A, B] with H.before still 1, then strips the arrival from the tiled layer and remaps H.before to 0. The hidden tile's reveal handle appears before A even though the floating arrival left the tile order intact. The canonical host layout path recalculates hidden slots in the draft order.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: incumbent hidden indices reused after splicing
- confidence: sure

## Forwarding an index preview erases the dragged incumbent's original cell before the inner fast hook runs
- where: src/layout/forward.ts:369 (forwardPreview)
- scenario: Wrap a custom cell-layout strategy in warp. Its getDropPreview uses the incumbent item's cell to draw a vacancy marker at the old cell during a same-parent index reorder. Called directly, the hook receives the current child and its saved cell. Through the wrapper, the draft splice has already removed that cell. Sorting the children back into incumbent order leaves the original placement missing, so the hook loses the vacancy marker.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: restores incumbent order but reuses draft item data
- confidence: sure

## A wrapped fast-preview fallback suppresses visible same-parent reorders
- where: src/layout/forward.ts:395 (forwardPreview)
- scenario: Wrap an index-based strategy in warp. Its layout positions items in the order the host supplies, and its optional getDropPreview returns null for a reorder to defer to layout. Preview moving the first child to the end. The wrapper lays out the changed order but returns accepted:false because layout did not explicitly set isPreview and the move is a reorder. The host uses that non-null fast result and never runs its canonical fallback, which would detect the changed rects and mark the preview active.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fallback acceptance is inferred only for arrivals
- confidence: sure

## Files read

src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts

<!-- done: 6 findings, files read: 4 -->
