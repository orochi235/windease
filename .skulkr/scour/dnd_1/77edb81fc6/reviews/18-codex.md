## An absolutely positioned target is clipped by an overflow ancestor outside its containing block
- where: src/dnd/DragController.ts:126 (targetBounds)
- scenario: Put an absolutely positioned drop target inside a static overflow-hidden wrapper, with the target positioned against a relative ancestor outside that wrapper. The visible part that extends outside the overflow wrapper cannot receive a drop. The bounds walk intersects the wrapper's viewport even though the target's containing block lets it escape that clip.
- evidence: read
- severity: medium
- size: function
- cause: clipping exceptions track fixed positioning only
- confidence: sure

## The DOM drag host lives outside the designated adapter boundary
- where: src/dnd/DragController.ts:62 (rectOf)
- scenario: Registering an element and sampling a drag makes a file outside src/react and the *-dom.ts adapters read element geometry and computed styles, then write data attributes and scroll offsets. The brief reserves those operations for adapters.
- evidence: read
- severity: low
- size: design
- cause: browser adapter implementation in an unsuffixed module
- confidence: sure

## Structural acceptance drops the sizing hints the wrapper inherits
- where: src/dnd/DragEngine/accept/prospective.ts:172 (projectedWrapItems)
- scenario: Give a pane a 240 px minSize and use an acceptPolicy that rejects projected children whose minSize exceeds 200 px. Stack or split onto that pane. The projected replacement has placement but no hints, so the policy can approve it even though stackNodes and splitInto copy the pane's sizing hints to the replacement.
- evidence: read
- severity: medium
- size: function
- cause: wrapper projection omits inherited sizing hints
- confidence: sure

## A newer target in another document masks the target in the pointer's document
- where: src/dnd/DragController.ts:350 (registerDropTarget)
- scenario: Render a target in the main document and register a second layer for the same node through an iframe portal. Start a drag in the main document and move over the first element. The newer layer supplies the merged bounds callback, which returns null for the other document. The older eligible layer is never hit.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/targets.ts
- size: design
- cause: document filtering follows layer merging
- confidence: sure

## A hidden source can claim the active drag
- where: src/dnd/DragEngine/engine.ts:190 (tryBegin)
- scenario: Hide a member and call tryBegin for that member, for example from a host reacting to a still-published grip under lifecycle throttling. The start succeeds, publishes the drag, and prevents another drag from starting even though checkAccept rejects that source at every destination.
- evidence: read
- severity: low
- size: function
- cause: start validation omits the source lifecycle
- confidence: sure

## Existing-stack docking overwrites selection made by a move listener
- where: src/dnd/DragEngine/commit/drop.ts:62 (commitDrop)
- scenario: Install a node.moved listener that selects another tab when a drop moves a child into a stack. Drop a floating pane onto a tab in a tear-enabled stack. The dock branch unconditionally writes the dropped tab as active after the listener runs. The stackNodes path uses STACK_ARRIVAL to preserve a selection changed during the move.
- evidence: read
- severity: medium
- size: function
- cause: docking writes activeId after the move outside the guarded stack-arrival path
- confidence: sure

## Structural drops can commit after a transaction listener closes admission
- where: src/dnd/DragEngine/commit/drop.ts:70 (commitDrop)
- scenario: Install a synchronous transaction.begin listener that sets the destination's config.accepts to false when a stack or split transaction begins. The region was accepting at release. The structural operation still moves the source because the last drag admission check ran before the transaction and the store's own validation does not implement config.accepts. The existing-stack dock branch already checks admission inside its transaction.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/store/wrap.ts
- size: design
- cause: policy validation precedes synchronous transaction listeners
- confidence: sure

## Tears can commit after a transaction listener closes admission
- where: src/dnd/DragEngine/commit/tear.ts:26 (dropTear)
- scenario: While a tear-enabled tab is hovering an accepting floating ancestor, install a transaction.begin listener that turns that destination's config.accepts to false when floatNode begins. The tab still tears out. floatNode validates locks and recomputes placement for the changed config, but the drag acceptance policy is never checked against it.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: the checked candidate does not carry a validation step into floatNode
- confidence: sure

## A failure in a controlled drop callback escapes the release handler
- where: src/dnd/DragEngine/commit/drop.ts:116 (commitDrop)
- scenario: Register a controlled child-order callback that throws while the host applies the proposed list. An ordinary insert calls it through commitControlled outside the drop's try/catch. Gesture.release cleans up and rethrows, so the engine propagates the failure through the pointerup handler despite commitDrop's trace-and-end contract. With controls on both sides, a throwing destination callback also prevents the source callback from being called.
- evidence: read
- severity: medium
- size: function
- cause: controlled dispatch runs outside the drop error boundary
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 9 findings, files read: 8 -->
