## A modal can strand the fallback ghost after its drop target unregisters
- where: src/react/dnd/overlayMount.ts:265 (useOverlayMount)
- scenario: In a browser without popovers, start a drag and open a modal in a shadow root the overlay watches because it contains a registered drop target. The fallback host moves into the modal. Unregister that last drop target while leaving its root and modal connected, then close the modal. The overlay keeps the root in its fallback bookkeeping but has stopped observing it, so the ghost stays in the closed dialog until some other observed change triggers a remount.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback roots stop receiving modal changes
- confidence: sure

## A text selection spanning sibling elements can hand a grip press to the browser's native drag
- where: src/react/dnd/pointerDrag.ts:366 (trackPress)
- scenario: In WebKit, select text across two sibling spans in a title grip and press on the selected text in the second span. If WebKit starts dragging the selection from the first span, that span is neither the pressed element nor anywhere on its event path. The suppression check lets the native drag start, and the pointer-driven gesture loses its move and release events. The grip should keep control of the press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native selection drag matched only by press ancestry
- confidence: likely

## Reopening a dialog in the grip's closed shadow root can leave an inert press eligible
- where: src/react/dnd/pointerDrag.ts:143 (watchModals)
- scenario: In a closed shadow root with two open modal dialogs, hold a touch on a grip in the front dialog. Before the timer arms, close and reopen the rear dialog to bring it to the front. Document hit-testing only sees the shadow host, and the root scan recognizes the reopened dialog as the same element that was behind the grip at pointerdown. The hold can start a drag from the now-inert dialog.
- evidence: read
- severity: low
- fix:
- size: function
- cause: modal hit-testing skips the grip's closed root
- confidence: sure

## A touch drag's fallback click guard can swallow an overlapping mouse click
- where: src/react/dnd/pointerDrag.ts:213 (swallowNextClick)
- scenario: On a touch-and-mouse device that emits legacy clicks without a pointer ID or source capabilities, press the mouse on a control before a touch drag releases over that control. If the drag's touchend cannot be canceled, release the mouse while the fallback guard is active and before the delayed touch click arrives. The guard never saw that mouse pointerdown, so it swallows the valid mouse click and removes itself, leaving the later touch click unsuppressed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release guard only records presses begun after drag release
- confidence: likely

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
