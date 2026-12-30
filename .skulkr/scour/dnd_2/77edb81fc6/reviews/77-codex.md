## A controlled source can be told the wrong destination after a store-backed transfer
- where: src/dnd/controlledOrder.ts:169 (prepareControlled)
- scenario: A source uses a host-owned order callback and the drop target uses a storeOrderCommit callback that routes the pane into another unlocked, uncontrolled container, for example an overflow container. The bare trial still lands in the requested target. The store-backed callback runs and the actual redirect passes admission, but the source callback receives the bare trial's toParentId, toOrder, and insertIndex because prepareControlled only refreshes the change when the committed parent equals the bare trial's parent. It should describe the actual admitted landing.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: bare trial fixes the destination before the order owner writes
- confidence: sure

## Geometry collection silently omits a child with an empty-string ID
- where: src/dnd/insertionIndex.ts:65 (childElementsForContainer)
- scenario: A host uses an empty string as a registered pane ID, for example by forwarding an external string key unchanged through asNodeId. React emits data-node="" for the pane. The flow drop resolver's child collection drops the pane even though it is a direct child carrying data-node, so its box cannot supply a midpoint or a structural drop target. An absent attribute and a present empty ID need distinct handling.
- evidence: read
- severity: low
- size: line
- cause: truthiness check for a string ID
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
<!-- done: 2 findings, files read: 19 -->
