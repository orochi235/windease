## The default drag ghost clips the start of the title near the left viewport edge
- where: src/react/dnd/defaultDragOverlay.tsx:62 (defaultDragOverlay)
- scenario: Drag a pane titled "Quarterly planning and budget" to a drop zone along the left edge. The chip is centered on the cursor, so at x=5 nearly half of it falls outside the viewport and the start of its label disappears. The chip should keep its label readable when the cursor reaches a viewport edge. Its maximum width only limits the width of the chip itself.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cursor centering without viewport clamping
- confidence: sure

## The fullscreen fallback can mount the ghost outside the active fullscreen element
- where: src/react/dnd/DragProvider.tsx:253 (useOverlayMount)
- scenario: Start dragging a grip in an outer shadow root and use a fullscreen shortcut to fullscreen a registered board inside a nested shadow root. On the overlay fallback path, the source's outer root was registered first. Its fullscreenElement is the host of the nested root, while the nested root exposes the fullscreen board itself. The portal host is appended as light DOM of the nested shadow host, outside the fullscreen board, so the ghost disappears. The fallback should resolve the actual fullscreen element before choosing a mount.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first-match selection of retargeted fullscreen elements
- confidence: sure

## The fallback ghost drifts if its modal animates while the pointer is still
- where: src/react/dnd/DragProvider.tsx:398 (useOverlayMount)
- scenario: On the no-popover path used by the fallback test in e2e/custom-strategy.spec.ts, give the translated modal a CSS transform transition and open it during a drag. Hold the pointer still while the modal slides. The inverse transform is sampled when the dialog opens and on later cursor, scroll, or resize updates. The modal's transform changes between those updates, so the ghost slides with the modal until another update realigns it. The ghost should stay at the recorded viewport cursor. This occurs with overflow visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback transform compensation sampled only on discrete updates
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
