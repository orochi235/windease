## Insertion-index module performs DOM measurement in core
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer, childRectsForContainer)
- scenario: A host calls the child-rectangle helper for a drop container → the core module queries descendants, reads parent elements and attributes, and measures client rectangles. The non-DOM module should consume plain geometry, with the DOM traversal and measurement in an adapter.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: design
- cause: DOM harvesting lives alongside the core midpoint calculation
- confidence: sure

## A present target layer drops optional geometry supplied by an earlier layer
- where: src/dnd/DragEngine/targets.ts:59 (mergedTarget)
- scenario: A host registers a scaled target with a scale and content-point callback, then adds a present layer for the same ID that provides bounds and a policy only → the merged target reports neither callback and drop calculations use fallback coordinates. Omitted options should retain the earlier answers under the layer contract.
- evidence: read
- severity: medium
- size: function
- cause: optional geometry getters bypass field-by-field inheritance
- confidence: sure

## A stack drop can pass the live tear policy and still commit as a plain move
- where: src/dnd/structuralDrop.ts:59 (dropStack)
- scenario: Drag a floating pane onto a tab in an existing stack with tear disabled. A transaction.begin listener sets tear to 'float' on that stack during stackDrop. Admission rechecks the live config and projects a dock, but the commit uses the earlier empty dock plan and moves the pane with floating placement, floated size, and source strategy state still attached. A drop admitted as a dock should apply the dock metadata and release the source.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: docking strategy and metadata plan are captured before the live admission check
- confidence: sure

## Tear detection treats a flow container as a floating ancestor
- where: src/dnd/DragEngine/tree.ts:45 (tearStrategyFor)
- scenario: A CSS-flow container keeps its desktop strategy configured and contains a stack with tear set to 'float'. Dropping a tab over the flow ancestor invokes the desktop float hook, removes the tab, and writes coordinates the flow container ignores. The flow ancestor should be skipped when finding the nearest ancestor that actually places floating children.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: float capability lookup ignores the node's flow render mode
- confidence: sure

## Rejection tracing retains a distinct entry for each changing diagnostic
- where: src/dnd/reject-trace.ts:11 (traceReject)
- scenario: With dnd tracing enabled, hold a drag over a full live container while its visible child count changes as content arrives. The built-in accepts.max rejection includes the count, so each distinct count adds a Set entry for the same target and rule. Ending the drag leaves those entries retained until another drag begins. The trace cache should bound its storage during the drag and release it at drag end.
- evidence: read
- severity: low
- fix: src/dnd/acceptsConfig.ts, src/dnd/DragEngine/engine.ts
- size: function
- cause: full volatile message is the deduplication key and reset is begin-only
- confidence: sure

## Same-parent structural drops bypass the configured child-count limit
- where: src/dnd/acceptsConfig.ts:55 (acceptsConfigAdmits)
- scenario: An application has four visible panes in a strip, enables split-on-drop, and changes accepts.max to 2. Dragging one of the strip's own panes onto a sibling's split band creates a group and leaves three visible children. The README exempts reorders and says a split checks the resulting list, but this split skips max because the source already belongs to the strip.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: direct parent equality stands in for a reorder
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
