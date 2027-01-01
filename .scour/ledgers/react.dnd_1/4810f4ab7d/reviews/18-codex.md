## Default drag cursor is missing inside closed shadow roots
- where: src/react/dnd/DragProvider.tsx:160 (DragOverlayPortal)
- scenario: Drag a pane using a grip styled with a local cursor in a closed shadow root, or move over a registered drop target in one. The controller supplies that root to the cursor watcher, but the watcher skips it. The document rule cannot override styles inside the root, so its local cursor stays in effect even when the drop is rejected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explicit exclusion of closed roots from cursor styling
- confidence: sure

## The fallback overlay can stay behind the active modal
- where: src/react/dnd/DragProvider.tsx:213 (useOverlayMount)
- scenario: With popovers unavailable, start a drag inside modal A. Open modal B above it, then mount a drop target in a shadow root during the drag. The modal observer can initially move the ghost into B, but the shadow watcher calls fallback again without the opened modal. Fallback picks A from the source ancestry and moves the ghost below B and its backdrop while B is still active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: modal selection is recomputed from the source even after a newer modal opened
- confidence: sure

## A transformed modal offsets the default ghost in the overlay fallback
- where: src/react/dnd/DragProvider.tsx:229 (useOverlayMount)
- scenario: With popovers unavailable, drag inside a modal styled with a CSS transform such as translateY(20px). The fallback nests the fixed overlay host inside the transformed dialog. The default ghost uses the viewport cursor directly as fixed offsets, but the dialog establishes the containing block, so the ghost is displaced from the pointer.
- evidence: read
- severity: low
- fix: src/react/dnd/defaultDragOverlay.tsx
- size: function
- cause: viewport coordinates used inside a local fixed-position containing block
- confidence: sure

## Removing an open modal can detach the fallback overlay for the rest of the drag
- where: src/react/dnd/DragProvider.tsx:280 (useOverlayMount)
- scenario: With popovers unavailable, start a drag outside a dialog, open a modal during the gesture, then unmount that modal through conditional JSX without calling close(). The fallback host was appended to the dialog. Removing the dialog detaches that host without changing the open attribute. The observer watches only attribute changes, so the portal stays in the detached subtree as the drag continues.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overlay fallback observes open attributes but misses removal of its mount parent
- confidence: sure

## A popover in an unrelated shadow root can cover the active ghost
- where: src/react/dnd/DragProvider.tsx:282 (useOverlayMount)
- scenario: During a drag, open a manual popover from a web component whose shadow root contains neither the grip nor any registered drop target. Its toggle event stays in that shadow root. The provider listens only on the document and the controller's known roots, so it never raises the drag popover above the newly opened one.
- evidence: read
- severity: low
- fix:
- size: design
- cause: top-layer tracking depends on non-composed events from registered drag surfaces
- confidence: sure

## Slotted content cannot start a drag from a handle inside a closed shadow root
- where: src/react/dnd/pointerDrag.ts:60 (insideGrip)
- scenario: Put a DragHandle around a slot inside a web component's closed shadow root, then press a light-DOM child assigned to that slot. The native event path includes the slot and handle, but the light-DOM child's assignedSlot is null for a closed root. The ancestry walk jumps to the light-DOM host and never reaches the handle, so the press is rejected.
- evidence: read
- severity: low
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: design
- cause: reconstructing the press path from DOM ancestry discards closed slot assignments
- confidence: sure

## A display-contents DragHandle loses touch drags on an inline child
- where: src/react/dnd/DragHandle.tsx:44 (DragHandle)
- scenario: Use the documented display-contents grip and wrap its label in an ordinary span. The grip has no box, and its binding applies touch-action to the span without giving that span a box that honors touch-action. A swipe beginning on the label can therefore scroll and cancel the drag even though the handle is set to claim touches.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts, src/react/styles.css
- size: function
- cause: the display-contents fallback applies touch-action to children without accounting for non-replaced inline boxes
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 7 findings, files read: 7 -->
