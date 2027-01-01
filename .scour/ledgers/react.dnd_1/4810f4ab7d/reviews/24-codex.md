## A newly visible grip can start a touch gesture before it has claimed touch input
- where: src/react/dnd/useDragHandle.ts:120 (useDragHandle)
- scenario: On a throttled store, show a panel whose mounted grip still renders the published hidden record. Touch the newly enabled source before the visibility publication. The handler starts tracking from truth, but the rendered grip still lacks `touch-action: none` (or the retained touch guard for hold mode). The browser can take the press as a scroll even though the drag handler has accepted it. The grip's rendered touch policy and its press eligibility should agree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: publication and truth used for different halves of press eligibility
- confidence: likely

## A transformed dialog can clip the fallback ghost at its edges
- where: src/react/dnd/DragProvider.tsx:280 (useOverlayMount)
- scenario: On a browser without the Popover API, start dragging a title from a modal with `transform: translateY(0)` and `overflow: hidden`, then move outside the dialog box. The fallback mounts the ghost inside the modal's fixed containing block. Its inverse transform aligns the coordinates, but the dialog still clips the ghost. The cursor-following overlay should remain visible beyond the dialog frame.
- evidence: read
- severity: low
- fix:
- size: design
- cause: coordinate correction leaves the ancestor clip in place
- confidence: sure

## Native drags of selected text can bypass the pointer gesture's dragstart guard
- where: src/react/dnd/pointerDrag.ts:237 (suppressNativeDrag)
- scenario: Select text in a handle and drag the selection with a provider threshold larger than the browser's native drag threshold. When the browser dispatches `dragstart` from the selection's Text node, the capture listener returns before checking ownership. The native drag can take over the press before the Windease threshold is met. The guard should resolve the Text node's element and prevent the owned native drag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: native drag origin assumed to be an Element
- confidence: likely

## A fallback ghost drifts while its modal animates under a stationary pointer
- where: src/react/dnd/DragProvider.tsx:373 (useOverlayMount)
- scenario: Without the Popover API, drag with the ghost mounted in a dialog that transitions its transform, for example when an inspector opens beside the dialog and moves it. Hold the pointer still while the transition finishes. The inverse matrix was calculated from a previous frame and stays there until another cursor sample or mount refresh, so the ghost moves with the dialog and can stop away from the pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: viewport alignment refresh tied to pointer samples
- confidence: sure

## A modal in an unrelated shadow root can cover the drag ghost
- where: src/react/dnd/DragProvider.tsx:344 (useOverlayMount)
- scenario: A drag is active between light-DOM panes when an application web component opens a modal dialog in its own shadow root, for example an authentication prompt. The dialog enters the top layer above the manual drag popover. The document mutation observer cannot see its `open` attribute across the shadow boundary, and the component's root is neither a drag source nor a drop layer. The ghost stays below the new modal even though the provider raises it for the same modal operation in the document.
- evidence: read
- severity: low
- fix:
- size: design
- cause: top-layer observation limited to known drag roots
- confidence: sure

## A concurrent pen drag can override the mouse drag's cursor
- where: src/react/dnd/DragProvider.tsx:156 (DragOverlayPortal)
- scenario: On a pen-enabled desktop, start a mouse drag over an accepting target in one provider and a pen drag over a rejecting target in another provider in the same document. Each provider injects a document-wide cursor rule. The most recently inserted rule wins for the physical mouse, so its accepting drag can show `not-allowed` as the pen moves.
- evidence: read
- severity: low
- fix:
- size: design
- cause: per-session cursor rules share the same document scope
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 6 findings, files read: 7 -->
