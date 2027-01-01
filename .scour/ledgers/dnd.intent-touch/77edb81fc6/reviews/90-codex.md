## A replacement drop surface can scroll the other rendering of its container
- where: src/dnd/DragEngine/targets.ts:95 (mergeAvailableLayers)
- scenario: A headless host registers a scrolling view of a container, then registers a second non-scrolling view of the same node with its own bounds. A drag near the edge of the second view can scroll the first view, for example when the views occupy the same screen rectangle in two alternate presentations. The bounds replacement clears other box-specific callbacks but retains the first view's scroll callback and its bounds. The second view should not drive the first one's scroller.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/types.ts
- size: function
- cause: stale scroller retained across a geometry replacement
- confidence: sure

## A frozen gutter can use the cell hidden behind the corner as its anchor
- where: src/dnd/paneLayer.ts:77 (stickyGutterAt)
- scenario: A grid has 100px columns, a 10px gap, a corner sticky on both axes and a top heading row sticky on y. Scroll horizontally by one column pitch so the next heading is directly behind the corner. At x=105 in the gap to the following heading, the corner and the covered heading both end at x=100. With the covered heading later in child order, it replaces the corner as the gutter's preceding pane regardless of z. The grid's cell probe then translates x by the covered heading's horizontal scroll offset, aiming at its column instead of the corner column whose gutter is visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tied gutter edges resolved by iteration order without pane depth
- confidence: sure

## An empty first block can make a vertical flow container resolve horizontal drops
- where: src/dnd/insertionIndex.ts:118 (axisFromRects)
- scenario: A CSS flow container has an empty first pane with a 100px width and zero height at (0, 0), followed by two indented 100×40 block panes at (120, 0) and (120, 40). The first pass skips the empty rectangle and sees no inline pair. The fallback returns x from the empty pane and the first real pane, despite block flow and the two usable boxes forming a vertical list. The left and right halves of a block then give different insertion seams, while its upper and lower halves should.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback reuses rectangles discarded by the axis scan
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

<!-- done: 3 findings, files read: 19 -->
