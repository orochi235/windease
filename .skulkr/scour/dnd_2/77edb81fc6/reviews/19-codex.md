## Insertion geometry helpers read the DOM from the core module
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: The exported insertion module includes a helper that queries elements and reads their attributes, and childRectsForContainer on line 57 calls getBoundingClientRect. These DOM reads belong in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: DOM harvesting lives beside core insertion arithmetic
- confidence: sure

## Split docking copies the floating size onto the permanent stack wrapper
- where: src/dnd/structuralDrop.ts:143 (wrapInPlace)
- scenario: Tear a tab into a float with tearSize and split-drop it into a tear-enabled stack wrap. The float has a temporary preferredSize and a sizeRecord with the prior size. The new wrapper copies the temporary size before moveNode calls applyMetadata and restores the pane's prior size. The containing strip sizes the new stack using the floated extent even after the tab has docked.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout-node-adapter.ts
- size: function
- cause: wrapper geometry captured before dock metadata is applied
- confidence: sure

## A lock set when the inner wrapper registers can leave the split half-committed
- where: src/dnd/structuralDrop.ts:162 (wrapInPlace)
- scenario: With drop.wrap enabled, a node.registered subscriber reacts to the generated stack by setting lock.move on the dragged pane. Setting locks from that event is supported and exercised by the structural drop tests. splitInto already committed the new strip and wrapInPlace has registered and shown the stack by the time moveNode checks the pane's new lock. moveNode throws and dropSplit catches it, leaving the original split plus an empty stack.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: wrapper fill is a separately guarded write after the split
- confidence: sure

## A replacement split resolver inherits the old target's handoff
- where: src/dnd/DragEngine/targets.ts:17 (mergedTarget)
- scenario: A stack registered by the React adapter cedes its body. Add a registration on the same ID that supplies its own getDropIntent and splits: true. The combined target retains the original cedes callback. At a point where the stack's new resolver and the enclosing strip both ask for a split, hitTargetAt hands the hover to the enclosing strip before asking the stack's resolver. The registered stack split should take the point it handles.
- evidence: read
- severity: medium
- size: function
- cause: split handoff remains bound to the replaced resolver
- confidence: sure

## Controlled drops propose a child that the same store move would prune
- where: src/dnd/controlledOrder.ts:66 (commitControlled)
- scenario: A controlled strip contains an autoPrune one-tab stack and another pane. Drag the stack's only tab into a seam in the strip. The proposed order inserts the tab but still includes the empty stack. If the host calls moveNode and then applies the proposal with setChildOrder, the move prunes the empty stack and setChildOrder rejects the proposal as a non-permutation. The acceptance projection already accounts for the disappearing stack.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: controlled order projection skips automatic departure changes
- confidence: sure

## A target can measure its bounds twice in a scrolling hover sample
- where: src/dnd/DragEngine/types.ts:79 (DropTarget)
- scenario: Drag along the edge of a React Container with a scrollRef while the scroller can move. The engine hit-tests the target, performs the scroll, then hit-tests again for fresh geometry, so the bounds callback reads layout both before and after the scroll in the same hover sample. The public callback documentation promises one read per sample.
- evidence: read
- severity: low
- size: line
- cause: callback documentation omits the post-scroll hit-test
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

<!-- done: 6 findings, files read: 14 -->
