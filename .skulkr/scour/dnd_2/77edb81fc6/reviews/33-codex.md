## Insertion geometry reads the DOM from the core module
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: A browser consumer calls the exported childRectsForContainer helper. The core insertionIndex module queries the element tree and reads layout at lines 51–75, crossing the required DOM adapter boundary.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM harvesting lives beside core index arithmetic
- confidence: sure

## A stack drop can skip docking when the source starts floating during transaction begin
- where: src/dnd/structuralDrop.ts:59 (dropStack)
- scenario: A headless DragEngine uses floatingStrategy with an inner layout and no ContainerHost. Drag a tiled child onto a pane to form a new tear-enabled stack. A stackDrop transaction.begin listener sets placement.floating to true on the source. Admission now projects docking and removes the floating flag from its projection. dropStack captured no docking plan before the event, and the store's host-based fallback has no float context. The tab lands carrying placement.floating, which admission projected would be cleared.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: docking mode captured before transaction observers run
- confidence: sure

## Split wrapper ID allocation can redirect a split into a different parent
- where: src/dnd/structuralDrop.ts:157 (dropSplit)
- scenario: A consumer's makeStackId allocator synchronously reconciles the workspace and moves the onto-pane to a different container while a drop.wrap split is being committed. The code already checked the old destination and captured its wrap config. It then calls splitInto, which resolves the pane's new parent and can split there using the old parent's settings and admission result. The drop should remain bound to its original destination.
- evidence: read
- severity: low
- fix:
- size: function
- cause: destination validation precedes a host callback
- confidence: sure

## A controlled destination receives an order for a container the drop would dissolve
- where: src/dnd/controlledOrder.ts:127 (commitControlled)
- scenario: An uncontrolled root contains a controlled autoUnsplit destination whose only child is an autoPrune group with one pane. Drag the pane from that group onto the destination. An uncontrolled move prunes the group, dissolves the destination, and promotes the pane to the root. The controlled drop instead proposes [pane] for the destination and identifies that destination as the pane's final parent. The order callback should represent the settled move, or admission should refuse the drop if that outcome cannot be represented.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/move.ts
- size: design
- cause: controlled arrival projection assumes the destination survives
- confidence: sure

## Checking a nested target repeatedly builds a quadratic ancestor list
- where: src/dnd/DragEngine/tree.ts:17 (dropBranchVisible)
- scenario: A workspace built from nested splits registers each enclosing pane as a drop target. Each hover checks branch visibility for every registration. getAncestorsTruth inserts each ancestor at the front of an array, taking quadratic work in branch depth for one target before the visibility scan can reject even an immediately hidden ancestor. A direct parent walk would take linear time per target and stop at the first hidden ancestor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: root-first array construction on the hover path
- confidence: sure

## Reject trace deduplication retains every distinct refusal until the next drag
- where: src/dnd/reject-trace.ts:10 (traceReject)
- scenario: Enable DnD tracing and keep a drag active while a dynamic workspace replaces registered target IDs or changes destination capacity. Each distinct target and refusal string is retained in the engine's set, including after the target is removed and after the drag ends. Its size grows with the number of distinct refusals even if only a few targets remain registered. The cache should be bounded and release its per-drag entries at teardown.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: unbounded per-engine deduplication set
- confidence: sure

## Geometry harvesting includes children from nested stores that reuse the container ID
- where: src/dnd/insertionIndex.ts:57 (childElementsForContainer)
- scenario: Render an independent windease workspace inside a pane of another workspace. Give both roots the ID workspace and both stores a child named details. When the outer drop target measures its children, the nested details element passes the parent attribute check and the outer resolver's child-ID filter. Its rectangle can supply a phantom seam or redirect a structural drop onto the outer details pane. Geometry harvesting should stop at the nested container's own boundary.
- evidence: read
- severity: low
- fix: src/react/Container.tsx
- size: function
- cause: DOM ownership inferred from a store-local string ID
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

<!-- done: 7 findings, files read: 15 -->
