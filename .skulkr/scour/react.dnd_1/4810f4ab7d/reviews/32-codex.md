## A mouse press on the same grip replaces a pending touch drag
- where: src/react/dnd/pointerDrag.ts:220 (trackPress)
- scenario: On a touchscreen laptop, put a finger on a default DragHandle and press the same handle with the mouse before the finger travels four pixels. The touch press blocks other touches, but blocks the mouse only when a hold timer exists. The mouse handler then calls replaceTrackedPress, which disposes the finger's session. Moving the finger no longer starts the drag even if the mouse never moves.
- evidence: read
- severity: low
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: function
- cause: one press slot shared across pointer types
- confidence: sure

## A late drag click can consume the exemption for a genuine later tap
- where: src/react/dnd/pointerDrag.ts:114 (swallowNextClick)
- scenario: On a browser that exposes touch clicks as MouseEvents, release a drag and tap a control within four pixels of the release point while the drag click is still pending. If the drag click arrives after the tap's pointerup but before the tap's own click, the drag click consumes the later release's exemption and gets through. The genuine tap's click is then suppressed. The exemption matches the input kind and coordinates but does not distinguish click targets.
- evidence: read
- severity: low
- fix:
- size: function
- cause: matching delayed clicks by release order
- confidence: likely

## Unregistering a shadow drop target can discard a modal opening in the document
- where: src/react/dnd/DragProvider.tsx:372 (useOverlayMount)
- scenario: During a drag with a registered shadow drop target, a callback calls showModal() on a document dialog and synchronously unmounts the shadow target. The root-removal callback disconnects the shared MutationObserver before its microtask can deliver the dialog's open mutation. It reattaches the observer but never raises the manual overlay popover for the missed opening, so the dialog covers the ghost. The missed modal is in the watched document.
- evidence: read
- severity: low
- fix:
- size: function
- cause: disconnect discards queued mutations for retained roots
- confidence: sure

## A fallback ghost drifts while its dialog animates
- where: src/react/dnd/DragProvider.tsx:398 (useOverlayMount)
- scenario: In a browser without showPopover, start a drag while a modal's CSS transform entrance transition is still running and pause the pointer. The fallback inverts the dialog's transform as sampled at mount or at the last pointer event. The remaining animation moves and scales the fixed ghost with the dialog until another pointer, scroll, or resize event realigns it. This happens with overflow visible and does not depend on modal clipping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fallback alignment omits transform animation frames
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
