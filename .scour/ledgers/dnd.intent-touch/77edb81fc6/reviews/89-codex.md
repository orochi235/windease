## A portal registration can detach nested drop hit-testing from its moving pane
- where: src/dnd/DragEngine/targets.ts:188 (drawnPoints)
- scenario: A nested container B is rendered in pane A, which shifts during its parent's insertion preview. Register A's ordinary body and then a separate portal for A. B's actual DOM ancestry still contains A's ordinary body with its container marker, so the controller gives B its logical carrier. But B's point is mapped through target(A), which now takes the portal's independent screen point. B is still drawn in the moving pane, so its bounds and intent should be probed using that pane's displacement.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/targets.ts
- size: design
- cause: logical pane mapping uses the winning registration's geometry
- confidence: likely

## A new stack view can inherit the old view’s tab-body measurement
- where: src/dnd/DragEngine/targets.ts:125 (mergeAvailableLayers)
- scenario: Register a tear-enabled stack's wide view with drawnPlacements, then register a separate narrower live view of the same stack with bounds and no drawnPlacements. Begin a drag programmatically without a pressed grip and tear out a tab. The merged target has the narrower view's frame and the wide view's body measurement. tearSizeReader takes that measurement before trying the active frame, so the floated tab gets the wide view's size.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/targets.ts
- size: function
- cause: body measurement inherited across unrelated geometry registrations
- confidence: sure

## An accepted insert advertises a visible seam for a pane the drop hides
- where: src/dnd/DragEngine/landing.ts:50 (landingPreviewFor)
- scenario: Drag a pane from another container to an explicit seam in a strip whose land hook calls hideNode on arrivals, for example to queue them until the user opens them. The trial keeps the arriving pane in childOrder, so the accepted hover publishes an insertion seam and a host drawing an insertion marker from it shows a pane landing in the strip. The committed pane is hidden. The seam calculation checks siblings' lifecycle changes but never checks the arrival's own visibility.
- evidence: read
- severity: low
- size: line
- cause: membership alone is used to decide whether the source has a rendered seam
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
