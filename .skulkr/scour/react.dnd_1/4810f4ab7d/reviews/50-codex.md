## A shadow popover can overtake the ghost just as its drop target unregisters
- where: src/react/dnd/overlayMount.ts:287 (useOverlayMount)
- scenario: During a drag, a component in a registered target's closed shadow root calls showPopover() on a manual popover and synchronously unmounts the last target in that root while leaving the popover open. The new popover goes above the ghost immediately, but its non-composed toggle is queued for a later task. Removing the root's listener misses the queued event, so the ghost stays behind the new popover. The root was registered when the popover opened. This is different from a popover opened in a root the drag never watched.
- evidence: read
- severity: low
- fix: src/react/dnd/overlayMount.ts
- size: function
- cause: shadow toggle listener removed before queued notification
- confidence: sure

## A rebuilt grip can start a drag through a newly inserted nested source
- where: src/react/dnd/useDragHandle.ts:173 (useDragHandle)
- scenario: Press an element inside a title grip, then have the chrome rebuild around that same DOM element before the pointer crosses the threshold. If the rebuild removes the old immediate parent and reparents the surviving element into a nested grip under the title grip, currentGripPath accepts the surviving element using flatTreeContains. ownsPress only checks the old path and cannot see the new nested grip. The outer pane starts dragging even though the nested grip now owns the press location.
- evidence: read
- severity: low
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/pointerDrag.ts
- size: function
- cause: ownership checked against stale press ancestry
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 2 findings, files read: 9 -->
