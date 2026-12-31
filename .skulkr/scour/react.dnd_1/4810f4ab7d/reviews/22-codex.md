## Selected text inside an explicit handle can start native drag and interrupt pointer DnD
- where: src/react/dnd/pointerDrag.ts:237 (trackPress)
- scenario: Select text in a custom `useDragHandle` grip that allows text selection, then press the selection and drag it. A browser can dispatch native `dragstart` from the text node that owns the selection. The suppression callback returns at its Element check, even though the text is inside the captured grip. The native drag takes over the pointer gesture instead of letting Windease finish it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native drag ownership excludes text-node sources
- confidence: sure

## The fallback can select a covered modal when multiple dialogs are already open
- where: src/react/dnd/DragProvider.tsx:263 (useOverlayMount)
- scenario: Open modal A over a board, begin a pointer press in A, and open modal B before the press crosses the drag threshold. With the popover fallback in use, the overlay starts after both dialogs are open. Its opening history is empty and it prefers the source's ancestor A, so the ghost starts behind B's backdrop and stays there until a later modal change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial fallback infers top-layer order from source ancestry
- confidence: sure

## Older mouse-release handling can miss the end of a chorded drag after a pen release
- where: src/react/dnd/pointerDrag.ts:124 (watchPrimaryMouseUp)
- scenario: On a device with both a pen and mouse, release a pen near the mouse drag position, then release the primary mouse button at that position within 64 ms while still holding the secondary button. A legacy `mouseup` without pointer identity is discarded based on the pen's time and position even though its remaining button mask records the mouse chord. The library misses the primary release until another event, which can cancel the drag instead of dropping at the actual release.
- evidence: read
- severity: low
- fix:
- size: line
- cause: time-and-position deduplication ignores the remaining mouse buttons
- confidence: likely

## Updating a background modal can move the fallback ghost behind the top modal
- where: src/react/dnd/DragProvider.tsx:319 (useOverlayMount)
- scenario: With the popover fallback in use, start a drag in modal A, then open modal B during the drag. The ghost correctly moves into B. If A then adds or removes a direct child, such as an inline validation message, the observer treats that child-list record as a fresh modal opening and promotes A to the end of `openedModals`. The ghost moves back into A, beneath B and its backdrop, while B remains the active modal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child-list records are treated as modal open transitions
- confidence: sure

## A popover opened in an unrelated shadow root can cover the drag ghost
- where: src/react/dnd/DragProvider.tsx:344 (useOverlayMount)
- scenario: Drag a panel in the main document while an independent web component opens an opaque manual popover in its open shadow root, such as a help panel opened by a shortcut. Its non-composed `toggle` event stays inside that root. The overlay watches the document and only the shadow roots used by the drag source or a registered drop target, so it never raises its own popover and the new panel paints over the ghost.
- evidence: read
- severity: low
- fix:
- size: design
- cause: top-layer tracking is limited to drag registration roots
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
