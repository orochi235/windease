## Removing a drop target can discard a modal-open notification for the drag overlay
- where: src/react/dnd/DragProvider.tsx:372 (useOverlayMount)
- scenario: During a drag with a manual-popover ghost, a host opens a document dialog with showModal() and synchronously unmounts the last registered drop target in a shadow root in the same task. The shadow removal disconnects the shared observer and discards the queued document dialog mutation before its callback runs. The dialog's toggle cannot raise the ghost because it has no popover attribute. The ghost stays below the modal until another raise trigger, although the new modal is in the watched document.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: disconnect discards queued mutations for still-watched roots
- confidence: sure

## A dialog already open when its shadow root registers can keep the drag ghost underneath it
- where: src/react/dnd/DragProvider.tsx:363 (useOverlayMount)
- scenario: During a drag, mount a shadow-root component that opens a modal, then registers a drop target inside it after the dialog's open mutation and toggle have been delivered. When that root joins the drag, the overlay installs observers for future changes but does not raise its manual popover above the existing modal. The root now contains a registered drop target, so this occurs within the maintained observation scope even though the dialog opened before registration.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: shadow registration observes future changes without synchronizing top-layer order
- confidence: sure

## An animating dialog moves the fallback drag ghost away from a stationary pointer
- where: src/react/dnd/DragProvider.tsx:399 (useOverlayMount)
- scenario: In a browser using the fallback, start a drag from a dialog during its CSS transform transition, then hold the pointer still as the dialog finishes sliding. The portal host keeps the inverse transform from its last alignment and moves with the dialog until another pointer, scroll, resize, or observed DOM event. The ghost should stay at the last viewport cursor coordinates. This happens with overflow visible and the ghost fully inside the dialog.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: fallback alignment is only sampled on discrete events
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 3 findings, files read: 7 -->
