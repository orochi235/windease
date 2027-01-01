## A zero-width flow child can switch a vertical drop list to horizontal
- where: src/dnd/insertionIndex.ts:117 (axisFromRects)
- scenario: A CSS block-flow container starts with an empty, zero-width pane aligned to the right and then has two full-width panes stacked vertically. The pair scan skips the empty pane and finds no inline line among the remaining panes, but the fallback measures the first two children again. Their large horizontal offset makes the resolver pick x, so moving down the list no longer selects the vertical insertion seams. The fallback should use the nonempty panes that actually establish the flow.
- evidence: read
- severity: medium
- fix: src/react/dnd/flowSeams.ts
- size: function
- cause: fallback reuses an unusable first pair
- confidence: sure

## A replacement bounds registration can inherit the old view's drawn tab sizes
- where: src/dnd/DragEngine/targets.ts:100 (mergeAvailableLayers)
- scenario: A headless host layers a new stack view over an existing one for the same node ID. The original registration supplies a 600-pixel tab body through drawnPlacements. The new active registration supplies bounds for a 300-pixel view and relies on deriving the body from its bounds. Tearing a tab still uses the 600-pixel body because drawnPlacements survives the geometry reset and tearSizeReader uses it before laying out the active bounds.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: bounds replacement leaves behind drawn geometry
- confidence: sure

## A zero-width sticky pane claims a grid cell probe at its collapsed edge
- where: src/dnd/paneLayer.ts:77 (stickyGutterAt)
- scenario: A grid uses a zero-pixel column track with a frozen row heading in it. On the collapsed heading's x coordinate and within its height, paneLayerAt correctly finds no positive-area heading, then stickyGutterAt returns that same heading as a frozen slot. cellProbePoint uses the invisible heading's resting transform to probe the grid instead of using the scrolling point or a real gutter.
- evidence: read
- severity: low
- fix:
- size: line
- cause: gutter scan accepts collapsed rectangles
- confidence: likely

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
