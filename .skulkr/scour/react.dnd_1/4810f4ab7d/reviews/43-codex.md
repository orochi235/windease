## Descendant layout effects can see a retired controller when a drag provider resumes
- where: src/react/dnd/DragProvider.tsx:106 (DragProvider)
- scenario: Put a DragProvider in a React Activity whose content stays mounted while hidden. A child uses a layout effect to start an imperative drag of a registered pane when the activity becomes visible. Hiding retires the controller and preserves the provider's committed ref. On reveal the child's layout effect runs before the provider's layout effect revives the same controller, so tryBegin returns false. The same child effect can start the drag on initial mount.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: design
- cause: retirement repaired after descendant layout effects
- confidence: likely

## A touch context menu can escape suppression after a hold has armed
- where: src/react/dnd/pointerDrag.ts:377 (trackPress)
- scenario: Use a hold drag with a delay below the browser's long-press menu delay. Once the hold arms, the gesture captures the pointer on documentElement. A touch contextmenu targeted at the capture element can carry the drag's exact pointer ID and type, but the event path lacks the original grip or icon. The handler returns before checking the pointer identity and the native context menu can interrupt the active drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: original DOM target required after pointer capture retargets the event
- confidence: likely

## A hold can start from slotted content after a modal makes it inert
- where: src/react/dnd/pointerDrag.ts:125 (watchModals)
- scenario: Put a light-DOM hold grip into an open shadow root's slot. While the finger waits, open a dialog in that same shadow root with a pointer-transparent backdrop and a dialog box away from the finger. The modal makes the grip inert, but the point lookup cannot hit the modal and the root scan starts at the grip's light-DOM document. It never visits the slot's root, so the hold can begin behind the modal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: modal scan follows DOM roots instead of composed ancestry
- confidence: likely

## The fallback ghost can stay under a modal when its root joins the drag
- where: src/react/dnd/overlayMount.ts:146 (frontLayer)
- scenario: In the no-popover fallback, dialog A opens during a drag and gets recorded. A component then opens dialog B in a shadow root and registers a drop target from that root, so the overlay begins observing it. If the captured pointer is outside the viewport as the root joins, there is no hit to clear the old ordering. The ghost stays under A even though B is now in the watched scope and is frontmost. Subsequent pointer movement does not resolve the layer because the fallback animation callback only aligns the current host.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale layer order after a shadow root joins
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

<!-- done: 4 findings, files read: 9 -->
