## A child layout effect cannot start a drag when its provider is revealed again
- where: src/react/dnd/DragProvider.tsx:106 (DragProvider)
- scenario: A child uses the controller to start a drag from its layout effect after mounting. This works on the first mount. When a Suspense boundary hides the visible provider, cleanup retires the controller. On reveal React runs the child's layout effect before the provider's layout effect, so the same tryBegin call returns false. The provider revives the controller after the one-shot start has already been lost. Strict Mode's layout-effect replay has the same ordering.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: descendant layout effects run before controller revival
- confidence: sure

## Canceling the ghost's popover opening leaves the drag without an overlay
- where: src/react/dnd/overlayMount.ts:188 (useOverlayMount)
- scenario: A host app uses a document capture beforetoggle listener to refuse new popovers while a blocking modal is open. Start dragging from inside that modal. The listener cancels the ghost's opening, and showPopover returns normally with the host still closed. The hook keeps popover mode enabled and portals into the hidden host, so the drag has no ghost even though the fallback can mount it inside the modal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: successful return mistaken for an open popover
- confidence: sure

## A boxless drag handle can still start a drag after its contents disappear
- where: src/react/dnd/pointerDrag.ts:98 (gripShows)
- scenario: A DragHandle with display: contents wraps a single title button. Press the button, then hide it with display: none before traveling the drag threshold, while the pane itself stays visible. The button stays connected and the composed path still passes, but the visibility check accepts the boxless wrapper independently of the hidden button. Crossing the threshold starts a drag even though the entire grip has disappeared.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: boxless wrapper counted as a visible grip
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
<!-- done: 3 findings, files read: 9 -->
