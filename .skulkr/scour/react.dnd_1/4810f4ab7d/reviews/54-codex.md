## Dragging to select text in a draggable panel can move the panel
- where: src/react/dnd/useDragHandle.ts:148 (useDragHandle)
- scenario: Render a documented whole-pane `<Panel draggable>` containing a text input, then drag across its value to select text. The preset uses this hook, which accepts the field press as a drag candidate. The shared tracker permits initial selection on editable content, but crossing the default 4px threshold starts a pane drag, clears the selection, and captures the pointer. The field should retain the gesture, as it does under the same panel configured with `reorder: true`.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: editable targets omitted from explicit grip eligibility
- confidence: sure

## The fallback ghost ignores popovers opened after mounting
- where: src/react/dnd/overlayMount.ts:238 (useOverlayMount)
- scenario: On a browser with popovers, have an application's `beforetoggle` handler cancel the drag host's attempt to open, the supported fallback path. Begin a drag in the ordinary page, then open a real popover in that same document over the cursor. The toggle listener only calls `raise`, which returns in fallback mode. With no current top layer, the frame path also returns without hit-testing, and the ghost stays behind the popover even when the cursor moves over it. The fallback should be able to mount the ghost in the open popover when it covers the drag.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: fallback ignores observed popover opens
- confidence: sure

## The fallback ghost counter-rotates for an ancestor outside the modal's top layer
- where: src/react/dnd/overlayMount.ts:62 (alignFallback)
- scenario: Open a native modal from inside a pane wrapper styled with `transform: rotate(10deg)`, and give the dialog itself `transform: translateX(10px)`. When the fallback ghost mounts in the dialog, the dialog's transform makes alignment run. The measured frame includes the wrapper's rotation from DOM ancestry even though the browser paints the top-layer dialog free of that wrapper's transform. Applying its inverse visibly displaces and rotates the ghost as the cursor moves. The correction should include only transforms that affect the painted dialog and its descendants. This occurs even when the dialog allows overflow.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: frame measurement crosses the top-layer boundary
- confidence: sure

## The fallback ghost drifts inside a dialog with a perspective transform
- where: src/react/dnd/overlayMount.ts:65 (alignFallback)
- scenario: Use a dialog with `transform: perspective(800px) rotateY(20deg)` and visible overflow, and drag while the ghost uses its fallback mount. The same affine inverse is applied across the viewport, but the transform scales the near and far sides differently. Moving across the dialog leaves the ghost offset from the cursor even where nothing clips it. Cursor alignment requires a correction that accounts for the perspective projection.
- evidence: read
- severity: low
- fix:
- size: design
- cause: affine inverse applied to a perspective projection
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
