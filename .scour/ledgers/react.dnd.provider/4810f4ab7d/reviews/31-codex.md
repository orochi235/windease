## Removing a watched shadow root can discard a queued modal opening
- where: src/react/dnd/DragProvider.tsx:372 (useOverlayMount)
- scenario: During a drag, open a dialog with showModal() in the document or a shadow root still used by the drag, then synchronously unregister the last drop target in another watched shadow root before the mutation callback runs. The shadow removal disconnects the shared observer and discards the queued open record. The popover stays below the new modal until another event raises it, even though the dialog is in a watched root.
- evidence: read
- severity: medium
- size: function
- cause: shared observer disconnected without processing pending records
- confidence: sure

## A newly watched drop target's modal can stay above the ghost
- where: src/react/dnd/DragProvider.tsx:363 (useOverlayMount)
- scenario: During a drag, open a modal inside a shadow root and mount a drop target in that dialog. If the dialog opens before the target registers, the observer misses its open attribute change. Registering the root starts observation but only repositions the fallback, leaving the active popover behind the modal even after the root becomes part of the drag.
- evidence: read
- severity: medium
- size: function
- cause: no top-layer synchronization when joining a watched root
- confidence: sure

## A locked grip inside a closed shadow root can start its enclosing pane's drag
- where: src/react/dnd/useDragHandle.ts:137 (useDragHandle)
- scenario: Put a move-locked panel's enabled DragHandle in a closed shadow root inside an unlocked ancestor panel's whole-pane reorder source. Press the inner grip and move beyond the threshold. The inner handler returns without reserving the native event because movablePane fails. The outer reorder handler sees the shadow host instead of the inner grip marker and starts dragging the ancestor. With the same grip in the light DOM, the outer handler sees the marker and leaves the press alone.
- evidence: read
- severity: medium
- size: line
- cause: native press reserved after source eligibility checks
- confidence: sure

## The fallback ghost stays below a modal opened over fullscreen content
- where: src/react/dnd/DragProvider.tsx:255 (useOverlayMount)
- scenario: In a browser without showPopover, drag in a fullscreen element and have the app call showModal() on its document-level dialog outside that element. The dialog enters the top layer above fullscreen. The observer sees the opening, but the fullscreen ancestry filter excludes the dialog from every fallback choice, so the ghost stays inside the fullscreen element below the dialog's backdrop.
- evidence: read
- severity: low
- size: function
- cause: DOM ancestry used in place of top-layer entry order
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 4 findings, files read: 7 -->
