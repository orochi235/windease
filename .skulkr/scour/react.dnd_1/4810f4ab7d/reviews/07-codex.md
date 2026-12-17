## A drag handle inside a native draggable ancestor can lose its pointer stream
- where: src/react/dnd/pointerDrag.ts:154 (trackPress)
- scenario: Put a visible panel's explicit grip inside a draggable card used for an HTML drag elsewhere on the card. Press the grip and move. The HTML drag starts on the card ancestor, whose event path excludes the grip. The window guard lets it through even though it came from the claimed press. The browser can then take over the gesture and strand or cancel the panel drag. A press claimed by the grip should suppress the ancestor's native drag while leaving native drags started elsewhere on the card alone.
- evidence: read
- severity: medium
- size: function
- cause: native drag source must be inside grip
- confidence: sure

## A boxless DragHandle loses immediate touch dragging
- where: src/react/dnd/DragHandle.tsx:46 (DragHandle)
- scenario: Use a DragHandle with style display: contents around a title or button to keep that child in the parent grid. The pointer handler still receives presses from the children, so mouse dragging works. The wrapper has no box on which touch-action can take effect and the inline-box correction covers ordinary inline display only. A finger can scroll the page and cancel the drag despite the default touch mode.
- evidence: read
- severity: medium
- size: design
- cause: touch claim attached to boxless wrapper
- confidence: sure

## Escape can dismiss a modal while canceling a drag inside it
- where: src/react/dnd/pointerDrag.ts:355 (trackPress)
- scenario: Open a native modal dialog with showModal(), begin dragging one of its panels, and press Escape to abort the move. The window handler cancels the drag but leaves the key's default action enabled. The browser also dismisses the dialog, so canceling one move can close the entire editor.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts, src/dnd/DragController.ts
- size: function
- cause: Escape cancellation leaves the native close action enabled
- confidence: likely

## A touch hold can swallow a mouse context menu on the same grip
- where: src/react/dnd/pointerDrag.ts:182 (trackPress)
- scenario: On a touch device with a mouse, keep a finger on a hold grip and secondary-click that grip at the touch position. On a browser that delivers contextmenu as a MouseEvent without sourceCapabilities, the fallback uses position and target alone, so it also prevents the mouse menu. The mouse's secondary-button menu should stay available during the independent touch gesture.
- evidence: read
- severity: low
- size: line
- cause: fallback ignores the secondary mouse button
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 4 findings, files read: 7 -->
