## A class-styled inline DragHandle lets the browser scroll instead of dragging
- where: src/react/dnd/DragHandle.tsx:42 (DragHandle)
- scenario: Give a title-bar DragHandle a class that sets display: inline and use the default touch behavior. The component sets touch-action: none but only converts inline to inline-block when display was supplied through the style prop. The browser ignores touch-action on the resulting non-replaced inline box, so a finger swipe in the scrollable pane can become a scroll and cancel the drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inline display checked only in the style prop
- confidence: sure

## Native drag suppression misses explicit grips inside a shadow root
- where: src/react/dnd/pointerDrag.ts:178 (trackPress)
- scenario: Mount the React tree in an open shadow root and drag an image or link inside a DragHandle in WebKit. The window capture listener sees the shadow host as the dragstart target, so grip.contains(target) fails. The explicit grip supplies no element-level onDragStart fallback. A native drag can take over and leave the pointer drag without a release or cancel.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/nativeDrag.ts
- size: function
- cause: native event ownership uses the retargeted window event
- confidence: sure

## Canceling in an earlier pointerup capture listener lets the release click through
- where: src/react/dnd/pointerDrag.ts:288 (trackPress)
- scenario: An app registers a window capture pointerup listener before the gesture and calls the public controller.cancel() when a drag must be refused at release. While that pointerup is already being dispatched, trackPress removes its original release listener and adds a replacement through consumeReleaseClick. The replacement misses the current dispatch and never installs the click guard, so the release can activate the button that the drag started on. The replacement listeners also survive until another matching pointer event or a blur.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release listener replaced during release dispatch
- confidence: sure

## The hold-to-drag context menu guard runs after descendant handlers can stop it
- where: src/react/dnd/pointerDrag.ts:384 (trackPress)
- scenario: Put a hold-to-drag handle inside editor chrome that stops contextmenu propagation to isolate it from the surrounding app. A touch long press still dispatches contextmenu, but the event never reaches the window's bubble listener. On a browser that opens a native menu for that press, the menu can interrupt the drag the hold just armed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: context menu guard listens in bubble phase
- confidence: sure

## Locking an inner grip lets its press drag the enclosing pane
- where: src/react/dnd/useDragHandle.ts:143 (useDragHandle)
- scenario: Wrap an outer group in a whole-pane DragHandle and give one nested panel its own title-bar DragHandle. Lock the nested panel with lock.move and leave the outer group movable. The inner grip remains on screen but loses its ownership marker, so a press on the locked title bar bubbles to the outer grip and drags the entire group. The inner grip's region should still reserve its press when it cannot start a drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one marker represents both grip ownership and drag eligibility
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
