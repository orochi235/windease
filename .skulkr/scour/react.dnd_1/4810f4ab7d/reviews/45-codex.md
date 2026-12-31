## A stale published lock can leave touch dragging disabled after unlock
- where: src/react/dnd/useDragHandle.ts:138 (useDragHandle)
- scenario: A throttled store holds a publication after clearing a pane's move lock. The pane is visible and movable in truth, but an explicit grip with its own touch-action styling still rejects touch pointerdown because available comes from the old locked publication. A mouse press on the same grip reaches the truth check and can drag.
- evidence: read
- severity: low
- fix: src/react/dnd/DragHandle.tsx
- size: function
- cause: published availability gates touch eligibility
- confidence: sure

## A selection spanning into a grip can start a native drag from outside it
- where: src/react/dnd/pointerDrag.ts:365 (trackPress)
- scenario: Select text starting in a heading beside a mouse grip and ending inside the grip. Press the selected part inside the grip and pull. The browser can dispatch dragstart on the outside element where the selection begins, which is neither on the press path nor related to its origin. The window guard lets that event through, so the browser takes over a press that should drive the windease drag.
- evidence: read
- severity: medium
- fix: src/react/dnd/nativeDrag.ts
- size: function
- cause: native drag attribution ignores the selection range
- confidence: likely

## The fallback ghost can stay behind a shadow-root modal after the front modal closes
- where: src/react/dnd/overlayMount.ts:281 (useOverlayMount)
- scenario: In a browser without showPopover, open a document modal, a modal in a registered shadow root, and a third modal in that order. Begin dragging in the third modal, move the captured pointer outside the viewport, and close that modal. With no element at the cursor and neither remaining modal in the observed opening history, likelyLayer chooses the document modal first. Moving back over the shadow-root modal does not repair the mount because the animation loop only aligns the existing host.
- evidence: read
- severity: low
- fix:
- size: function
- cause: provisional modal mount is never rechecked on pointer return
- confidence: sure

## A fullscreen shadow host can hide its own fallback ghost
- where: src/react/dnd/overlayMount.ts:180 (useOverlayMount)
- scenario: In a browser without showPopover, make an editor's custom element fullscreen and drag a pane rendered inside its open shadow root. The fullscreen element is the host itself. The fallback appends the portal container as a light-DOM child of that host. An editor whose shadow template has no slot never renders the portal container, so the drag has no visible ghost.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback appends to the fullscreen host's light DOM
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
