## A registered target on an inactive page can take the drop
- where: src/dnd/DragEngine/tree.ts:48 (branchShown)
- scenario: A headless host registers overlapping targets under two children of a page strategy wrapping a strip, and switches pages while keeping both registrations and their last bounds. Both children remain lifecycle-visible. The inactive page's target can win by depth or registration order and pass the release visibility check. The page strategy already reports which children are shown, so the inactive branch should be excluded.
- evidence: read
- severity: medium
- size: function
- cause: visibility query gated on an effective stack
- confidence: sure

## A host-filtered child can still receive drops through its registered subtree
- where: src/dnd/DragEngine/tree.ts:48 (branchShown)
- scenario: A ContainerHost uses a strip with includeChild filtering a recursive child out, while a headless DropTarget bound to that child retains its bounds. The child remains lifecycle-visible. Hover and release still accept the target because the function returns before consulting includeChild. The filter should exclude the target as soon as the host stops laying out that branch.
- evidence: read
- severity: medium
- size: line
- cause: host filter checked only after determining the parent is a stack
- confidence: sure

## Testing a stack hover changes which strategy the store uses after cancellation
- where: src/dnd/DragEngine/tree.ts:125 (stackArrangementFor)
- scenario: An unhosted container has a custom strategy ID, and a DragEngine's getStrategy supplies stackStrategy for that ID. Hover a stack intent onto one of its children and cancel the drag. The intent check calls wraps before the drop trial and persists the lookup as a headless strategy note. Subsequent store.stackNodes calls can now treat that parent as a stack and add a tab where the same store call before the canceled drag would create a wrapper. The strategy used to plan a gesture should only affect stack classification within that gesture's trial or commit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts, src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: speculative classification persists an engine-local strategy on the store
- confidence: sure

## A controlled insert omits a cell assigned by the destination's land hook
- where: src/dnd/controlledOrder.ts:91 (commitControlled)
- scenario: A grid's land hook assigns incoming panes a fixed cell and its canAccept admits an insert only when that cell is present. With a controlled destination, the accepted insert trial sees the assigned cell, but the order callback receives neither the cell nor an indication to write it because the intent was insert. A host applying the proposal gets a different grid placement if its own reconcile path leaves the placement to its controlled data. Report the changed cell from the same trial that supplied the order.
- evidence: read
- severity: medium
- size: function
- cause: settled cell reporting gated by the original intent
- confidence: likely

## Splitting a flow child into a tear-enabled wrapper skips docking the incoming float
- where: src/dnd/DragEngine/tree.ts:184 (splitDockingFrom)
- scenario: A flow container has drop.wrap configured to create a stack with tear: 'float'. Register a split intent onto one of its children and drag a floating pane from a floating strategy into that split. The new stack is a placed container, but the node used to classify it inherits render: 'flow' from the split destination. effectiveStack exits early, so the drop skips docking and the float's metadata and source strategy entry can survive its move into the new tab stack.
- evidence: read
- severity: medium
- size: function
- cause: prospective wrapper inherits the destination's render mode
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
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 5 findings, files read: 18 -->
