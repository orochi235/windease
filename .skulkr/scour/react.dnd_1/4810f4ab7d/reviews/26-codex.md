## The fallback overlay keeps removed modal dialogs alive for the duration of a drag
- where: src/react/dnd/DragProvider.tsx:330 (useOverlayMount)
- scenario: In a browser using the fallback overlay, open a modal during an active drag and then unmount it from React while it is still open. The observer records the dialog when it opens, but removal is reported against its parent. The overlay moves away from the detached dialog while openedModals continues to hold the dialog and its subtree. Repeating the mount/open/unmount sequence accumulates detached subtrees until the drag ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: modal tracking only removes entries on mutations targeting the dialog
- confidence: sure

## A transformed modal clips the fallback ghost when the pointer leaves the dialog
- where: src/react/dnd/DragProvider.tsx:279 (useOverlayMount)
- scenario: Use the browser fallback with a modal styled with transform and overflow: auto, as in the fallback test's transformed-dialog setup. Drag from inside the dialog past its edge. The portal host remains inside the modal and the inverse transform corrects its coordinate system, but the ghost is still clipped by the modal because its fixed containing block is inside that overflow clip. It should remain visible at the pointer.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: coordinate compensation leaves the ghost inside the modal's overflow clip
- confidence: likely

## Opening an unrelated shadow-root popover can cover the drag ghost
- where: src/react/dnd/DragProvider.tsx:345 (useOverlayMount)
- scenario: Start a drag in the main document and open a full-size popover from a separate shadow-root widget with no registered drag source or drop target. The widget enters the top layer above the existing ghost. Its toggle event does not cross the shadow root, and watchDragShadows never registers that root, so the overlay is never raised as it is for the same widget in the light DOM.
- evidence: read
- severity: low
- fix:
- size: design
- cause: top-layer tracking is limited to the document and drag-participating shadow roots
- confidence: sure

## The release threshold is skipped when the primary button ends a pending chorded press
- where: src/react/dnd/pointerDrag.ts:402 (trackPress.onMove)
- scenario: Press the primary button on a grip, hold the secondary button too, then release the primary button at the first sampled position beyond dragThreshold. A browser that reports the chord transition as pointermove with button 0 and no primary bit takes the cancel branch because begun is false. This also removes the mouseup fallback before it can act. Releasing at the same coordinates without the chord evaluates the release against the threshold and performs the drag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the chord release path requires an already-started drag
- confidence: sure

## Adding content to a background modal moves the fallback ghost behind the top modal
- where: src/react/dnd/DragProvider.tsx:320 (useOverlayMount)
- scenario: Start dragging in modal A, then open modal B so the fallback overlay follows B. While B stays open, append a direct child to A, such as loading a status message. The observer treats that child-list change as A newly opening and moves A to the end of openedModals. The overlay jumps into A even though B remains topmost.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child-list mutations rewrite modal opening order
- confidence: sure

## An external grip claims touches for a pane in a hidden branch
- where: src/react/dnd/useDragHandle.ts:151 (useDragHandle)
- scenario: Render a pane's DragHandle in a separate toolbar, then hide its parent or an enclosing group while leaving the pane's own lifecycle visible. The grip still exposes draggable=false and applies touch-action: none through DragHandle. The pointer handler also reserves its press and may suppress a native drag. DragEngine.tryBegin refuses the gesture because the ancestor is hidden, leaving the toolbar grip unable to drag or scroll by touch. An unavailable grip should leave those interactions alone.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: grip availability omits ancestor visibility
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 6 findings, files read: 7 -->
