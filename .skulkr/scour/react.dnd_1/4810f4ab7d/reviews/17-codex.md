## Removing an open modal can leave the drag overlay mounted off-document
- where: src/react/dnd/DragProvider.tsx:280 (useOverlayMount)
- scenario: In a browser without the Popover API, start a drag from outside a modal, open a modal during the drag, and dismiss it by unmounting its JSX while the pointer is still down. The fallback moves the overlay host into the modal on open, but observes only changes to the open attribute. Removing the dialog takes the overlay host with it, and the ghost disappears for the rest of the drag instead of returning to the document body.
- evidence: read
- severity: low
- size: function
- cause: fallback ignores modal removal
- confidence: sure

## Two active drag providers repeatedly raise each other's overlay popovers
- where: src/react/dnd/DragProvider.tsx:253 (useOverlayMount)
- scenario: Start drags in two independent providers in one document, for example by using two fingers on separate panes. Each provider treats the other's overlay popover opening as an external popover opening. It hides and reopens its own host, which queues another open toggle for the other provider to handle. The overlays keep issuing toggle events until a drag ends.
- evidence: read
- severity: medium
- size: function
- cause: overlay hosts trigger one another's raise handlers
- confidence: sure

## A handle inside a closed shadow root cannot drag its slotted content
- where: src/react/dnd/useDragHandle.ts:54 (ownsPress)
- scenario: Render a DragHandle around a slot inside a closed shadow root and press the light-DOM label projected into the slot. The press reaches the grip through the slot, but ownsPress reconstructs ancestry using assignedSlot, which is null for that closed slot. It follows the label's light-DOM parent and never reaches the grip, so the same handle works on its own padding but not on the projected label.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: press ownership reconstructed from ancestry that hides closed slots
- confidence: sure

## A drag can survive navigation of the iframe that owns the pointer
- where: src/react/dnd/pointerDrag.ts:429 (trackPress)
- scenario: Mount the provider in the parent document and portal a grip into a same-origin iframe. Start a drag there, then navigate the iframe while the button is down. The listeners that can finish that drag belong to the old window. If the navigation sends pagehide without a blur or pointercancel, active tracking has no handler for it. Unmounting the grip also leaves an active session alone. The surviving provider keeps the old session and rejects new presses.
- evidence: read
- severity: medium
- size: function
- cause: active tracking handles blur but ignores pagehide
- confidence: likely

## A transformed modal offsets the fallback ghost from the pointer
- where: src/react/dnd/DragProvider.tsx:229 (useOverlayMount)
- scenario: In a browser without the Popover API, drag a pane inside a modal styled with transform: translateX(40px). The fallback appends the fixed overlay host inside the dialog. The transform makes the dialog the containing block for its fixed descendants, but defaultDragOverlay still uses viewport clientX and clientY. The ghost appears at the cursor coordinates relative to the dialog and may be clipped by the dialog's overflow.
- evidence: read
- severity: low
- size: design
- cause: viewport coordinates used in a modal's local containing block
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
