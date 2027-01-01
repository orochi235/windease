## An explicit drag handle can start a touch drag before its touch behavior is enabled
- where: src/react/dnd/useDragHandle.ts:157 (useDragHandle)
- scenario: A custom chrome keeps a DragHandle mounted while a throttled store holds its node's published show transition. The node is visible in truth and the unavailable handler still starts tracking a finger, but the handle has no touch-action claim and a hold handle has no prebound non-passive touch guard. A swipe can start browser scrolling and cancel the pointer instead of dragging. The handler and its browser gesture setup should agree about when touch dragging is available.
- evidence: read
- severity: low
- fix: src/react/dnd/DragHandle.tsx
- size: function
- cause: touch setup and pointer eligibility read different store projections
- confidence: sure

## A dialog inside an unrelated shadow root can cover the drag overlay
- where: src/react/dnd/DragProvider.tsx:318 (useOverlayMount)
- scenario: In a React app using a web component for dialogs, start dragging in the main document and open the component's shadow-root dialog with showModal while the drag is active. With no source or drop registration in that root, its open attribute is outside every observed subtree, so the dialog enters the top layer above the drag popover and the ghost remains behind it. Opening the same dialog in the light DOM raises the ghost.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: design
- cause: top-layer observation only covers DnD shadow roots
- confidence: sure

## A transformed modal can clip the fallback drag ghost
- where: src/react/dnd/DragProvider.tsx:280 (useOverlayMount)
- scenario: In a browser without the Popover API, drag out of a modal dialog whose CSS uses a transform and overflow auto or hidden. The overlay host mounts inside the modal and its inverse transform aligns its coordinates with the viewport, but the modal is still the host's fixed containing block and clips the ghost at its overflow boundary. The ghost should continue to follow the cursor beyond the modal.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fallback mount inherits the modal's clipping
- confidence: sure

## The fallback overlay retains dialogs that unmount during a drag
- where: src/react/dnd/DragProvider.tsx:330 (useOverlayMount)
- scenario: In a browser without the Popover API, keep a drag active while the app opens and unmounts modal dialogs. Each opening adds the dialog to openedModals. Removing the dialog produces a child-list record on its parent, so it is never removed from that array, even after the host moves back to a surviving mount. Repeating the sequence retains every detached dialog subtree until the drag ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: modal tracking handles attribute changes but misses removals
- confidence: sure

## A nested scroller can take over an explicit handle's touch drag
- where: src/react/dnd/DragHandle.tsx:49 (DragHandle)
- scenario: Use the built-in whole-pane drag handle for a panel whose chrome contains a scrollable list. A finger moving on a row inside that list can scroll it and cancel the pointer, even with the default touchScroll setting. The browser evaluates pan permissions only up to the nearest scroll container, so setting touch-action on the outer grip does not claim that touch as the default handle behavior promises.
- evidence: read
- severity: low
- fix:
- size: design
- cause: touch-action is set outside the descendant scroll container
- confidence: likely

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 5 findings, files read: 7 -->
