## A shadow target removal can discard the modal opening that should raise the ghost
- where: src/react/dnd/DragProvider.tsx:372 (useOverlayMount)
- scenario: During a drag, open a modal with showModal() in the drag document and synchronously dispose the last drop target in a registered shadow root before the mutation observer runs, for example when opening the modal replaces a view. Disconnecting the shared observer discards the queued document mutation. The manual overlay stays below the new modal until a later event raises it, even though the modal is in the watched document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: disconnect discards queued mutations from every observed root
- confidence: sure

## A press can start a drag from slot fallback content that stopped rendering
- where: src/react/dnd/pointerDrag.ts:69 (currentGripPath)
- scenario: Press a span rendered as fallback content of a slot inside a drag grip. Before moving past the threshold, let the component add a light-DOM child assigned to that slot. The pressed span disappears from the rendered tree but remains connected and parented to the slot. The old path therefore passes revalidation and moving starts the drag. A pending press should lose ownership when the slot replaces its pressed content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot fallback ancestry is accepted after slot assignment hides it
- confidence: sure

## A fallback ghost drifts with an animating modal while the pointer is still
- where: src/react/dnd/DragProvider.tsx:398 (useOverlayMount)
- scenario: In a browser without showPopover, start a drag from a modal with a CSS transform transition and pause the pointer as the modal translates. The inverse transform is computed at the last pointer sample. The CSS transition changes the containing block without a DOM mutation on each frame, scroll, or window resize, so the ghost moves away from the pointer and can remain offset after the transition ends. The ghost should stay at the last viewport cursor position. This also occurs with overflow visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback alignment does not follow changes to the containing block between pointer samples
- confidence: sure

## Files read
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts
<!-- done: 3 findings, files read: 7 -->
