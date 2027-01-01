## A replacement hit box inherits the depth of the box it replaced
- where: src/dnd/DragEngine/targets.ts:99 (mergeAvailableLayers)
- scenario: A canvas host registers a nested target A with depth 2, then registers a second rendering of A as a floating overlay with its own bounds and no depth. Where the overlay overlaps a target B of depth 1, A wins using the original rendering's depth. The replacement box should use its own depth, which defaults to 0, just as it uses its own frame and coordinate mapping.
- evidence: read
- severity: low
- fix:
- size: line
- cause: depth survives a geometry replacement
- confidence: sure

## A replacement hit box inherits the previous view's tear measurements
- where: src/dnd/DragEngine/targets.ts:99 (mergeAvailableLayers)
- scenario: Register a 600px-wide view of a tear-enabled stack with drawnPlacements, then register a narrower 300px rendering of that stack with bounds but without drawnPlacements. A tear from the newer rendering can read the older view's 600px body as if it came from the newer one. Without a matching measurement, the tear should derive the body from the 300px view's own frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drawn body sizes survive a geometry replacement
- confidence: likely

## Hover reports a visible insertion seam for an arrival the drop hides
- where: src/dnd/DragEngine/landing.ts:50 (landingPreviewFor)
- scenario: Drag a pane between two visible children of a container whose land hook calls hideNode on the arrival. The trial leaves the source in the target's childOrder but hidden. Hover still returns the requested insertion seam, or counts the visible panes up to the hidden source, so a consumer drawing an insertion line from the accepted hover advertises a visible slot that the drop will leave empty.
- evidence: read
- severity: low
- fix:
- size: line
- cause: landing checks parentage without checking the arrival's visibility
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
