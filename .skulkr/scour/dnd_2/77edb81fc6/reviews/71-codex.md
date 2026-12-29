## A tear into a displaced desktop uses the cursor in the wrong coordinate space
- where: src/dnd/DragEngine/targets.ts:343 (candidateFor)
- scenario: In the displaced-tear setup in src/dnd/DragEngine.displaced.test.ts, the desktop is drawn 100px below its resting position. At screen y=110 the resolver is correctly asked at drawn y=210, but the tear plan sends raw y=110 to tearInputAt. That helper subtracts the desktop's drawn origin y=100 and places the window at local y=10. The point hit at rest corresponds to local y=110. With a desktop large enough to avoid clamping, the floated window lands 100px above the cursor.
- evidence: read
- severity: medium
- size: line
- cause: tear candidate discards the mapped hit point
- confidence: sure

## Displaced hit testing drops a target that relies on the documented frame default
- where: src/dnd/DragEngine/targets.ts:184 (displacedFrame)
- scenario: A headless host provides a nested target with bounds and an empty clips list, and leaves frame unset as allowed by DropTarget. The target is hit until its parent's childPoints starts mapping the pointer during a preview. The displaced path now requires frame and skips the target even when the mapped point is inside bounds. With no clips, bounds should supply the frame just as the type documents.
- evidence: read
- severity: low
- size: line
- cause: displaced path omits the bounds fallback
- confidence: sure

## Auto-scroll can lose the scrolling box's mapped point when the target disappears from the resting layout
- where: src/dnd/DragEngine/targets.ts:203 (scrollPoint)
- scenario: A stationary drag previously hit a nested target. A layout preview then withholds that target in the resting layout, so childPoints returns undefined for it, while the preview moves the enclosing pane holding its scroller. The engine can still try its previous scroll target with no new hit. scrollPoint falls back to the raw cursor before consulting within, so the edge ramp measures against the displaced box at the wrong point. The scrolling pane's mapping is still available and should govern the edge ramp.
- evidence: read
- severity: low
- size: line
- cause: scroller owner lookup gated on the target's point
- confidence: likely

## New stack drops read tearing from the wrong config layer
- where: src/dnd/DragEngine/tree.ts:128 (dockingFromFor)
- scenario: A headless DragEngine supplies floating and stack strategies through getStrategy, with no host or store strategy registration for the source's custom floating strategy. Map stack to floatingStrategy(stackStrategy) and set stackConfig.inner.tear to float. Stack a floating pane from the custom parent onto a pane in another container. The top-level tear check exits before reading the effective stack, and the store's fallback cannot discover the engine-only source strategy. The pane keeps its old float metadata and the new wrapper can draw it as a window instead of docking it as a tab.
- evidence: read
- severity: medium
- size: function
- cause: outer config checked before resolving the effective stack
- confidence: sure

## The source owner gets the bare proposal as toOrder after the destination owner reorders it
- where: src/dnd/controlledOrder.ts:127 (commitControlled)
- scenario: In the mixed-control case in src/dnd/DragController.controlled-order.test.ts, the source has a host callback and the destination uses storeOrderCommit to reverse the proposed order. The accepted and committed destination is [y, x, b], but the source callback receives toOrder [b, x, y]. A source host using toOrder to update its model sees a different order from the settled destination promised by the README. The destination callback still needs the original proposal so it can reverse it once.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts, src/dnd/controlledOrder.ts
- size: function
- cause: callback input and settled destination metadata share the bare trial reader
- confidence: sure

## A scrolling pane can steal the frozen slot of the heading being dragged
- where: src/dnd/paneLayer.ts:32 (paneLayerAt)
- scenario: Scroll a grid far enough that an ordinary body cell lies under a sticky column heading. Drag that heading and hover over its own original slot, where it covers the body cell. The front-pane scan skips the heading entirely and returns the body cell before it can check the frozen band. The grid's cell probe can consequently aim at the scrolling row. The heading should hold its frozen slot while staying ineligible as the pane to drop onto, as it does when the slot has no body cell beneath it.
- evidence: read
- severity: medium
- size: function
- cause: source excluded from occlusion before classifying its frozen slot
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

<!-- done: 6 findings, files read: 19 -->
