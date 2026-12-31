## A modal opened in a closed shadow root covers an existing drag overlay
- where: src/react/dnd/DragProvider.tsx:232 (useOverlayMount)
- scenario: During a drag inside a web component with a closed shadow root, call showModal() on a dialog in that root → the dialog and backdrop enter the top layer above the ghost, and the ghost is never raised. Document observation cannot cross the shadow boundary and watchDragShadows publishes only open roots.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: modal observation excludes closed drag roots
- confidence: sure

## A popover opened during a drag can cover the drag ghost
- where: src/react/dnd/DragProvider.tsx:221 (useOverlayMount)
- scenario: A board opens a native manual popover over a hovered drop target while a drag is already active → the new popover paints above the overlay host in top-layer order and hides the ghost over the target. Opening a popover does not change a dialog's open attribute or emit fullscreenchange, so neither of the existing raise triggers runs.
- evidence: read
- severity: low
- size: function
- cause: raise triggers omit popover openings
- confidence: sure

## Hold handles in a closed shadow root fail to suppress their own long-press menu
- where: src/react/dnd/pointerDrag.ts:208 (trackPress)
- scenario: Render a touchScroll="hold" handle containing a link inside a closed shadow root and long-press it → the window listener sees the shadow host in the contextmenu path, so its ownership test fails and the native menu can interrupt the drag. The dragstart listener already listens inside the grip's root to handle the same retargeting.
- evidence: read
- severity: medium
- size: function
- cause: contextmenu suppression only listens outside the shadow root
- confidence: sure

## A legacy mouse click can be swallowed by an earlier touch drag
- where: src/react/dnd/pointerDrag.ts:135 (swallowNextClick)
- scenario: On a touch browser with a mouse or trackpad that exposes click as a MouseEvent without sourceCapabilities, finish a touch drag and promptly click a control within four pixels of the release point → the mouse press has a different pointer ID and leaves the touch guard armed. The mouse click has no pointer identity and is canceled as if it came from the touch drag.
- evidence: read
- severity: low
- size: function
- cause: legacy click guard tracks intervening touches only
- confidence: sure

## The body fallback hides the drag ghost under a native modal
- where: src/react/dnd/DragProvider.tsx:253 (useOverlayMount)
- scenario: Use a browser that supports dialog.showModal() but lacks HTMLElement.showPopover(), and drag a card inside a modal dialog → the fallback portals the ghost to body outside the top layer, so the dialog and backdrop cover it for the whole gesture. The overlay's z-index cannot raise it above the modal.
- evidence: read
- severity: low
- size: function
- cause: fallback always mounts in body
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 5 findings, files read: 7 -->
