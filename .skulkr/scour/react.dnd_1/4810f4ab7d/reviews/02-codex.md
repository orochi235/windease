## A hold can start on a replacement node that inherited the pressed node's ID
- where: src/react/dnd/useDragHandle.ts:115 (useDragHandle canBegin)
- scenario: A consumer keeps a toolbar grip mounted for a pane ID. While the finger is waiting out a hold, the app unregisters the pane and registers and shows a new pane with the same ID under the same parent. The still-connected grip starts dragging the replacement when the timer expires. The pending press should be discarded when the original pane ceases to exist.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: pending press checks the ID and parent but discards the original lifecycle identity
- confidence: sure

## The latest provider to start dragging dictates the cursor for all drags in the document
- where: src/react/dnd/DragProvider.tsx:151 (DragOverlayPortal)
- scenario: On a hybrid device, start a mouse drag in one provider and then a touch drag in another provider in the same document. If the mouse target accepts and the touch target rejects, the later document-wide cursor rule overrides the mouse's grabbing cursor with not-allowed. The mouse cursor can flip when the touch drag changes hover or ends even though the mouse target never changed.
- evidence: read
- severity: low
- fix: src/react/dnd/DragProvider.tsx
- size: design
- cause: independent sessions install competing document-wide cursor styles
- confidence: sure

## Another finger can disarm suppression of a delayed drag-release click
- where: src/react/dnd/pointerDrag.ts:97 (swallowNextClick)
- scenario: Finish a touch drag from a clickable tab in a browser that delivers the release click later. Put another finger down before that click is dispatched. The window's pointerdown listener disposes the click filter even though the second finger has a different pointer ID. The first finger's release can then activate the tab after the drop.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: every new pointerdown clears a filter intended for a specific touch
- confidence: sure

## A pointer press can take over an imperative replacement drag of the same node
- where: src/react/dnd/pointerDrag.ts:216 (trackPress begin)
- scenario: A consumer subscribes to the controller to hand off a drag to a custom interaction mode. On the first start notification it cancels and calls tryBegin again for the same node. The original trackPress sees the same draggingId and installs its pointer capture and listeners. Moving or releasing the original pointer now updates or drops the replacement session, which belongs to the consumer.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: node ID is used as an identity for the entire drag session across a synchronous notification
- confidence: sure

## Pen and touch drags can lose their release when the source is replaced before crossing an iframe
- where: src/react/dnd/pointerDrag.ts:220 (trackPress begin)
- scenario: Start dragging a panel by pen or touch, and let its preview replace the original pressed element. The browser loses the implicit capture on that element. Move over an embedded iframe and release in it without switching focus. Pointer events now go to the iframe's window, so the original drag's window listeners and the controller's fallback both miss the release. The drag stays active. The stable capture target used for the mouse path would keep delivery in the original window.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: line
- cause: stable capture is restricted to mouse pointers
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
