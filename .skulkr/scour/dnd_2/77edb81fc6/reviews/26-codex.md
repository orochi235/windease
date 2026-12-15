## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: React measures a drop target through childRectsForContainer → the non-adapter insertion-index module queries descendants, reads attributes and measures DOMRects. Those reads belong in a DOM adapter so the core module contains only geometry arithmetic.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/react/index.ts, a DOM adapter for child measurement
- size: design
- cause: DOM harvesters colocated with core arithmetic
- confidence: sure

## Independent drag engines suppress and reset each other's refusal traces
- where: src/dnd/reject-trace.ts:3 (traceReject)
- scenario: Two engines on separate stores with the same IDs drag concurrently with DnD tracing enabled → the first refusal in one engine can suppress the same refusal in the other. Starting another drag clears that same shared set, allowing a repeat in the original drag.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/intent.ts, src/dnd/acceptsConfig.ts
- size: design
- cause: module-global drag deduplication state
- confidence: sure

## A split can commit after a transaction observer disables drops
- where: src/dnd/structuralDrop.ts:119 (dropSplit)
- scenario: A host's transaction.begin listener sets the destination strip's config.accepts to false when splitDrop begins. The drop was accepted immediately before that event → dropSplit rechecks identity and wrapper availability, but still calls splitInto and changes the tree. It should recheck drag acceptance against the new config before the first mutation.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: stale acceptance across transaction.begin
- confidence: sure

## A floating source can stack into a different container than the one that accepted it
- where: src/dnd/structuralDrop.ts:25 (dropStack)
- scenario: Drop a float onto a pane to create a tear-enabled stack. A dockStack transaction.begin listener moves the onto-pane to another accepting-capable strip with config.accepts false. The closure recomputes where to dock, and stackNodes captures the pane's new parent after that event → it creates the stack in the other strip without that strip ever accepting the drag. It should abort when the original destination changes.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: stack destination resolved anew after transaction.begin
- confidence: sure

## Hiding an ancestor leaves its registered descendants eligible for drops
- where: src/dnd/DragEngine/targets.ts:70 (hitTargetAt)
- scenario: A headless host registers fixed bounds for a root and a nested tray, then hides the group containing the tray. The tray's own lifecycle stays visible. Drag over the tray's former bounds → the deeper target can still claim the hover and receive the pane, even though its hidden ancestor removed the subtree from the layout.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: visibility checked only on the destination node
- confidence: sure

## The midpoint API accepts bounds for the wrong axis
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A headless caller reuses a list of left/right bounds after changing the configured arrangement from horizontal to vertical. The call with axis 'y' still typechecks → every top/bottom midpoint is NaN and the helper returns the append seam for every pointer position. The argument types should require the bounds for the selected axis.
- evidence: read
- severity: low
- size: design
- cause: axis and bounds shape typed independently
- confidence: sure

## Files read
src/dnd/DragEngine/index.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/insertionIndex.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 6 findings, files read: 15 -->
