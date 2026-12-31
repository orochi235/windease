## Fallback ghost can mount outside the actual fullscreen element in nested shadow roots
- where: src/react/dnd/DragProvider.tsx:253 (useOverlayMount)
- scenario: In a browser without popovers, register a drop target in an outer shadow root before registering another in a nested shadow root. During a drag from the light DOM, fullscreen an element inside the nested root. The outer root reports the inner shadow host as its retargeted fullscreenElement, so the first-match lookup appends the ghost there instead of inside the actual fullscreen element. An inner host without a slot also leaves the appended light-DOM ghost unrendered.
- evidence: read
- severity: low
- size: function
- cause: first retargeted fullscreen element wins
- confidence: sure

## A moving containing block displaces a stationary fallback ghost
- where: src/react/dnd/DragProvider.tsx:399 (useOverlayMount)
- scenario: In a browser without popovers, start a drag inside a translated modal and pause the pointer. Let the modal finish a CSS transition of its translation while the pointer stays still. The overlay keeps the inverse measured at the last cursor sample, so it moves with the dialog and stops away from the cursor until another sample, scroll, or resize. This happens with overflow visible and the ghost fully inside the dialog.
- evidence: read
- severity: low
- size: function
- cause: viewport correction is sampled only on input and selected DOM events
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 2 findings, files read: 7 -->
