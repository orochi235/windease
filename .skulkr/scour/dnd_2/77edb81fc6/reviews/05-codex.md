## The insertion-index core module reads and measures DOM elements
- where: src/dnd/insertionIndex.ts:39 (childRectsForContainer)
- scenario: The normal Container drop-target path calls this helper with its element → the core module queries DOM children, reads their attributes, and measures their bounds. Those reads belong in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/index.ts, src/index.ts
- size: function
- cause: DOM harvesting lives beside the pure index calculation
- confidence: sure

## A wrapped split drop sends the dragged pane back to its old parent under throttling
- where: src/dnd/structuralDrop.ts:82 (wrapInPlace)
- scenario: Enable store throttling and split-drop a panel from a tray onto a pane in a different container with drop.wrap enabled → splitInto moves the panel in truth, but wrapInPlace immediately reads its old published parent and builds the wrapper there. Moving the panel from the new two-child split into that wrapper can also auto-unsplit the new group. The wrapper should land in the new split. If the old parent auto-pruned when the panel left, registering the wrapper there throws after the split already committed its mutations.
- evidence: read
- severity: high
- size: function
- cause: published topology read between steps of a transaction
- confidence: sure

## A controlled source proposes an order that moves a surviving pin
- where: src/dnd/controlledOrder.ts:48 (commitControlled)
- scenario: Drag a out of a controlled parent ordered [a,b,p,c] with p pinned at slot 2 → the source callback receives [b,p,c]. The same uncontrolled move settles the source as [b,c,p] so p keeps slot 2. The controlled callback should propose that same order.
- evidence: read
- severity: medium
- size: function
- cause: source removal filters the list without applying the store's pin settlement
- confidence: sure

## A staggered publish can hang drag hit-testing in an apparent ancestry cycle
- where: src/dnd/DragEngine/tree.ts:13 (isWithin)
- scenario: Start with B nested in A. With a one-node publish batch, dirty A with setMeta, then move B to the root and move A into B before the next publish. After A publishes first, its published parent is B and B's still-published parent is A. Hover either container while dragging an unrelated panel → the ancestry walk loops between A and B, blocking the next publish and the UI. The live tree is acyclic and the check should follow that tree.
- evidence: read
- severity: high
- size: line
- cause: unbounded ancestry walk over independently published records
- confidence: sure

## Switching a stack to a strip can leave its children tearing out as tabs
- where: src/dnd/DragEngine/tree.ts:35 (tearStrategyFor), src/dnd/DragEngine/tree.ts:50 (dockingFromFor)
- scenario: Use a stack with tear: 'float' inside a desktop, then call setStrategy on the stack to turn it into a strip. The store preserves config during the switch. Dragging a strip child over the desktop still takes the tear path, and inserting a floating child into the strip can still take the dock path and clear floating placement. Both behaviors should require the relevant container to be a stack.
- evidence: read
- severity: medium
- size: function
- cause: tear config is interpreted without checking the current strategy
- confidence: sure

## A controlled drop can write through a parent's control during a pending reparent
- where: src/dnd/controlledOrder.ts:40 (commitControlled)
- scenario: Start dragging a panel from an uncontrolled tray in a store configured with notifyMs. Move it imperatively to a controlled tray during the drag, then release over a third uncontrolled tray before the next publication. The acceptance check sees the controlled tray as the source, but commitControlled reads the old published membership and returns false. The drop moves the panel without consulting the current source's callback.
- evidence: read
- severity: medium
- size: function
- cause: control lookup and order proposal use published membership
- confidence: sure

## A two-child horizontal flow uses vertical hit-testing while reordering
- where: src/dnd/insertionIndex.ts:67 (axisFromRects)
- scenario: In a horizontal CSS flex row with two reorderable children and no declared axis, drag one past the other while keeping the pointer above the other child's vertical midpoint. The flow drop-target hook filters out the source before inference. The single remaining rect forces the y default, so dragging to the far right still proposes the before seam. Infer from the two measured children before removing the source from the insertion list.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: axis inference runs after source filtering
- confidence: sure

## An inline frame callback can overwrite the handle for a newer queued frame
- where: src/dnd/DragEngine/samples.ts:61 (SampleQueue.request)
- scenario: A headless scheduler runs the first sample inline and defers subsequent samples. A drag subscriber queues a new point during that inline hover, so its deferred handle is stored before the first request returns. The first request then overwrites it. Cancel the drag, start another, and queue its first point before the old deferred callback runs → the old callback survives cancellation, consumes the new drag's point, and clears the new frame's bookkeeping.
- evidence: read
- severity: low
- size: function
- cause: shared scheduled flag cannot identify which request owns the handle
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

<!-- done: 8 findings, files read: 14 -->
