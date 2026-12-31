## A newly opened modal in a registered closed shadow root does not stop a pending hold
- where: src/react/dnd/pointerDrag.ts:112 (watchModals)
- scenario: Start a hold-to-drag press in the document with a drop target registered inside a closed shadow root. Before the hold arms, open a modal inside that root. The document hit test cannot see past the closed host, and the modal query only walks the document and the roots around the pressed grip. The hold timer can therefore start a drag from a pane the modal has made inert. This concerns a root already used by the drag system and a drag starting under a modal.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: pending press checks omit registered drop roots
- confidence: likely

## The popover ghost stays detached if the app replaces the document body mid-drag
- where: src/react/dnd/overlayMount.ts:265 (useOverlayMount)
- scenario: Start a drag in a same-origin iframe whose host app swaps the iframe document's body during navigation without replacing the document. The window pointer session and its document element survive, but the old body takes the popover host with it. While popover mode is active the observer ignores child-list changes, and the portal stays attached to the old host even as the drag continues in the same document.
- evidence: read
- severity: low
- size: function
- cause: popover mount assumes the body stays connected
- confidence: sure

## A delayed legacy touch click can escape suppression and consume the next tap instead
- where: src/react/dnd/pointerDrag.ts:240 (swallowNextClick)
- scenario: In the legacy MouseEvent click path, finish a touch drag whose touchend cannot be prevented. Tap the same spot with another finger before the first delayed click is dispatched. If the first click arrives after the second finger's pointerup, the later-release check exempts that first click and removes the second finger's entry. The drag release can activate a click handler, and the second finger's intended click can then be swallowed.
- evidence: read
- severity: low
- size: function
- cause: unlabeled clicks assigned to later releases ahead of the original release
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
<!-- done: 3 findings, files read: 9 -->
