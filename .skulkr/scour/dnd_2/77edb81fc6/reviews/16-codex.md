## The core insertion-index module performs DOM queries and measurement
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: A headless adapter uses the core DnD surface with plain geometry. The same core module also houses traversal of actual Elements and getBoundingClientRect reads, crossing the required core/DOM adapter boundary. The traversal and measurement belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/dnd/insertionIndex-dom.ts
- size: design
- cause: DOM harvesters live alongside pure seam arithmetic
- confidence: sure

## Locking the new split group during registration leaves a partial split
- where: src/dnd/structuralDrop.ts:125 (wrapInPlace)
- scenario: Enable drop.wrap and use the node.registered pattern already exercised in structuralDrop.test.ts to set lock.arrange on each newly created split group. splitInto finishes filling the split with the two panes. wrapInPlace registers and shows the extra wrapper, then reorderInParent throws on the split group's lock. The error is swallowed and the result is a split with the source still bare and a visible empty wrapper. The initial split and wrapper fill should complete together, with the new group's lock applying to subsequent gestures.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: the wrapper fill runs outside the guarded split build and rechecks locks after mutation
- confidence: sure

## A lock set at transaction start can interrupt docking after the stack has been built
- where: src/dnd/structuralDrop.ts:25 (dropStack)
- scenario: Tear a pane that has a fixed placement.size into a floating parent, then stack it on another pane with stackConfig.tear set to float. A transaction.begin listener sets lock.resize on the pane for the dockStack operation. prepareDock validated restoring the old size before that listener ran. stackNodes builds the stack, then finish throws when restoring size. The pane enters the stack with its floating placement and temporary size record still present. The resize refusal should be resolved before the stack changes.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: dock cleanup validation precedes the transaction.begin callbacks
- confidence: sure

## A newer split resolver can lose to an ancestor because the old resolver still decides whether to cede
- where: src/dnd/DragEngine/targets.ts:19 (mergedTarget)
- scenario: A stack inside a split-enabled container has its normal React drop registration. A second registration on that stack supplies splits and a getDropIntent that returns a split over its body, leaving cedes unspecified. The inherited React cedes closure consults its original resolver, which returns an insert there, and hitTargetAt gives the hover to the ancestor's split. The inner registration's new split answer should control the handoff.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: ceding remains bound to the overridden intent resolver
- confidence: sure

## Live reorder previews move a pinned pane out of its held slot
- where: src/dnd/DragEngine/tree.ts:115 (landingIndexFor)
- scenario: In a strip with visible child order [X, A, P, B], pin P at index 2 and drag X to the end. The pin simulation yields [A, B, P, X], but the hover exposes only seam 3. The live preview splices X into [A, P, B] at that seam and lays out [A, P, B, X]. P moves to index 1 during the drag and jumps back to index 2 on commit. The preview should hold P in the same slot as the committed order.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/layout/preview-items.ts
- size: function
- cause: a projected order that reroutes incumbents is reduced to the source's seam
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
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 5 findings, files read: 14 -->
