## A replacement target can size a torn tab from the previous view
- where: src/dnd/DragEngine/targets.ts:100 (mergeAvailableLayers)
- scenario: A headless host registers a stack's bounds and drawn body sizes, then layers another rendering of the same stack over it with different bounds and no drawn-placement reader. The merge switches the frame to the second view but keeps the first view's drawnPlacements. On tear, the reader in src/dnd/DragEngine/commit/tear.ts uses the first view's body size before it tries to derive one from the second view's extent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: body measurements are inherited across geometry owners
- confidence: sure

## A zero-width flow child can switch a vertical writing mode's insertion axis
- where: src/dnd/insertionIndex.ts:118 (axisFromRects)
- scenario: A vertical-lr block-flow container has a first child with zero width and nonzero height, followed by a regular block starting at the same x and y and more blocks progressing along x. There is no pair on an inline line. The inline scan skips the empty box, but the fallback reuses it, skips the blockFlow answer, and picks y on the tied origins. The React flow resolver calls this with inline y and blockFlow true, so it computes insertion lines along the wrong axis.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex.ts
- size: function
- cause: fallback uses the first pair even when it has no usable geometry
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

<!-- done: 2 findings, files read: 19 -->
