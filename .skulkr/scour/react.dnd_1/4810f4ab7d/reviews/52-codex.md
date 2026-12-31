## A new modal inside a closed slot's root can let a pending press start a drag behind it

- where: src/react/dnd/pointerDrag.ts:112 (watchModals)
- scenario: Assign a light-DOM DragHandle to a slot in a closed shadow root. Press it, then let a timer open a sibling dialog with showModal() inside that root before the drag threshold or hold delay expires. The grip is now inert, but the document hit test returns the shadow host and the DOM ancestor walk never reaches the closed slot because assignedSlot is null. Neither modal check sees the dialog, so the pending press can start a drag even though the modal took interaction away from the grip.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: modal checks lose closed slot ancestry
- confidence: likely

## Moving a former drop target's shadow host to another window can take the fallback ghost with it

- where: src/react/dnd/overlayMount.ts:163 (resolveMount)
- scenario: During a drag that uses the fallback, unregister a target inside a shadow host and move that host to a same-origin popup document with adoptNode and append. The connected host stays in seen and its root stays observed. Open a dialog created in the original document inside that root after the move. The dialog retains its original prototype, so onMutations recognizes the opening, records the modal as frontmost, and appends the ghost into the popup even though the drag and cursor belong to the original document.
- evidence: read
- severity: low
- fix:
- size: function
- cause: retained shadow roots are checked for connection but not document ownership
- confidence: likely

## Replacing a tracked press silently discards its supplied stop callback

- where: src/react/dnd/pointerDrag.ts:305 (replaceTrackedPress)
- scenario: Supply TrackPressOptions.onStop to replaceTrackedPress to clear application state tied to the press, then release below the threshold or cancel. The wrapper overwrites the supplied callback with its own owner cleanup, so the press stops and the application state stays set. The same options passed to trackPress directly do call the callback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: internal stop handler replaces the supplied callback
- confidence: sure

## The fallback ghost stays below a popover opened in the same document

- where: src/react/dnd/overlayMount.ts:238 (useOverlayMount)
- scenario: In a browser with popovers, cancel the ghost's own opening via beforetoggle so it falls back to a fixed host under body. During the drag, open an existing document popover over the cursor. Its toggle reaches the observer but only calls raise(), which returns immediately in fallback mode. Opening changes neither the DOM children nor the observed open attribute, and the frame loop skips mount resolution when there was no previous layer. The popover covers the ghost even though it is in a watched root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: popover toggle never updates fallback top-layer order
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
