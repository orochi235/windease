## Auto-scroll uses the logical slot for an independently positioned target
- where: src/dnd/DragEngine/targets.ts:239 (scrollPoint)
- scenario: A headless host registers a portal target with geometryCarrier returning null and a scroller on that same fixed box, using the default scroll owner. Its logical parent projects the target's pane 80px down during preview. Hit-testing uses the fixed portal, but auto-scroll adds the logical 80px displacement. A pointer in the middle of a 200px portal scroller can start scrolling it at the bottom edge. Both checks should use the fixed box.
- evidence: read
- severity: medium
- size: function
- cause: default scroller uses the logical point instead of the target point
- confidence: sure

## A mixed controlled drop can notify the old destination after a store callback reroutes it
- where: src/dnd/controlledOrder.ts:169 (prepareControlled)
- scenario: A pane is dragged from A to B. A has a storeOrderCommit callback that transfers it to an accepting, uncontrolled C, while B has a host-owned order callback. The controlled drop checks and admits the store callback's redirect, then calls B with B's unchanged order and a proposal naming C as the destination. B has no order change to apply, yet its callback runs as the destination owner. The final handoff should use the admitted tree's owners.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: destination callback captured from the bare trial before the admitted redirect
- confidence: sure

## Overlapping inline panes are treated as a vertical list
- where: src/dnd/insertionIndex.ts:116 (axisFromRects)
- scenario: A flow container has two 100px inline-block cards on one line, with a negative margin overlapping them by 20px. Their measured boxes start at x=0 and x=80 with the same y. The inline check rejects that pair because their horizontal extents overlap, then blockFlow returns y. The drop resolver reads vertical seams and cross-axis bands for a horizontal row. It should infer the row from the two measured boxes even when they overlap.
- evidence: read
- severity: medium
- size: function
- cause: detecting inline alignment requires disjoint boxes
- confidence: sure

## A dragged sticky corner can resolve to the header scrolling behind it
- where: src/dnd/paneLayer.ts:41 (paneLayerAt)
- scenario: In a horizontally scrolled grid, a corner pane sticks on both axes and a later-column header sticks only on y. Give the header an earlier childOrder position than the corner with explicit grid cells. While dragging the corner, hover its visible slot where the header has scrolled underneath. The first scan correctly finds the higher-z corner, then the gutter fallback picks the header because it is first in childOrder. cellProbePoint offsets through the header and can resolve to a different column instead of preserving the corner's slot.
- evidence: read
- severity: medium
- size: function
- cause: sticky-source fallback discards the front pane and scans in child order
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/landing.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/hand-preview.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/paneLayer.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 4 findings, files read: 19 -->
