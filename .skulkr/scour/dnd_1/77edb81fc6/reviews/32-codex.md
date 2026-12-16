## A newer hover during transaction.begin can still commit the old drop
- where: src/dnd/DragEngine/engine.ts:458 (DragEngine.commitDrop)
- scenario: A synchronous engine host releases over A. A moveNode transaction.begin subscriber samples the pointer over B, which immediately replaces the offer. The original commit's live check still passes because A remains registered and the gesture is still active, so the pane moves into A. The release should abort once its offer is superseded.
- evidence: read
- severity: medium
- size: function
- cause: commit liveness checks the registry entry but ignores the active offer
- confidence: sure

## A previously returned collapse drag starts answering for a different source
- where: src/dnd/DragEngine/engine.ts:265 (DragEngine.tryBegin)
- scenario: A host retains collapseDrag() for a drag of a panel, cancels, and begins dragging a group. Once the group hovers a panel-only target, the retained panel drag still lists the panel in ids but answers accepts(target) using the new group's candidate and draggingId. The answer should remain tied to its original drag or become inactive.
- evidence: read
- severity: low
- size: function
- cause: per-drag callback reads engine-wide candidate and source
- confidence: sure

## Removing the latest order control loses an earlier mounted control
- where: src/dnd/DragEngine/engine.ts:169 (DragEngine.registerOrderControl)
- scenario: A host registers a controlled container's order callback, then mounts a second controller for that container during a host handoff. When the second controller unregisters while the first remains registered, subsequent drops directly mutate the order and neither callback runs. The remaining owner should receive the proposed order.
- evidence: read
- severity: medium
- size: function
- cause: order registration replaces the previous owner and disposal deletes the slot
- confidence: sure

## A drop can commit after the target loses its geometry
- where: src/dnd/DragEngine/engine.ts:458 (DragEngine.commitDrop)
- scenario: A cross-container insert reaches transaction.begin. A listener detaches its target element while leaving the logical container and registration in place. A DragController registration then reports present() false and bounds() null, but its merged registry entry keeps the same identity. Admission still moves the pane into a surface that can no longer receive a hit.
- evidence: read
- severity: medium
- size: function
- cause: live commit guard equates a registered target with a present target
- confidence: sure

## Scrolling inside a shadow slot can leave the hover on a target that moved away
- where: src/dnd/DragController.ts:606 (DragController.bindWindowScroll)
- scenario: Register a light-DOM drop target assigned to a slot inside a shadow root's scrolling wrapper. Leave the wrapper unregistered as a scroller and scroll it with the pointer stationary during a drag. The target's getRootNode() is the document, so the controller never subscribes to the shadow root that contains the scroller. Its cached hover and drop styling persist until the next pointer sample.
- evidence: read
- severity: medium
- size: function
- cause: scroll listener discovery follows DOM roots instead of composed ancestry
- confidence: sure

## Wrap admission misses placement written by the floating slot replacement
- where: src/dnd/DragEngine/accept/prospective.ts:162 (projectedWrapItems)
- scenario: A hosted floating strategy implements place and release, leaving replace unset. A pane carries x: 500 but its layout clamps the visible window to x: 200 after the viewport shrinks. When splitting onto the pane, the acceptance list copies x: 500 into the proposed wrapper. The commit releases the old slot and calls place at the laid-out position, writing x: 200. A destination policy that checks wrapper placement can refuse a split that would fit.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: prospective wrapper copies the old placement without projecting the release-and-place result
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

<!-- done: 6 findings, files read: 8 -->
