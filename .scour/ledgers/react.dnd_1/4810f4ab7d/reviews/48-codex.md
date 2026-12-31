## A pending drag press can select the handle's text
- where: src/react/dnd/pointerDrag.ts:465 (trackPress)
- scenario: Give a title-bar DragHandle ordinary selectable text and a 12px threshold, then press and move 6px before letting go. The browser can select text because the selectstart guard is installed only after the drag begins. The held grip is supposed to suppress selection, and releasing this press leaves the unwanted selection behind.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: selection guard starts after the threshold
- confidence: sure

## A revealed DragProvider refuses a drag started by a child's layout effect
- where: src/react/dnd/DragProvider.tsx:106 (DragProvider)
- scenario: Place a DragProvider inside a Suspense boundary and let a child call controller.tryBegin for an already-visible pane from a layout effect. After the boundary hides and reveals previously committed content, React reruns the child's layout effect before the provider's. The provider's hide cleanup retired the same controller, so tryBegin returns false even though the boundary commits the visible workspace. The controller should accept the drag when descendant layout effects run.
- evidence: read
- severity: low
- fix: src/react/dnd/DragProvider.tsx
- size: function
- cause: controller revives after descendant layout effects
- confidence: sure

## The fallback ghost is invisible in a fullscreen shadow host without a default slot
- where: src/react/dnd/overlayMount.ts:180 (useOverlayMount)
- scenario: On a browser without showPopover, fullscreen a custom workspace element whose open shadow root renders the panels directly and has no default slot. Drag a visible panel. The fallback appends the overlay host to the fullscreen element's light DOM, where it has no rendered slot, so the pane and targets remain usable but the ghost disappears. The shadow tree can render a ghost inside the fullscreen workspace.
- evidence: read
- severity: low
- fix: src/react/dnd/overlayMount.ts
- size: function
- cause: fullscreen mount ignores the rendered shadow tree
- confidence: sure

## Closing the modal that holds the fallback ghost can strand it in a hidden dialog
- where: src/react/dnd/overlayMount.ts:265 (useOverlayMount)
- scenario: With showPopover unavailable, drag from the main document while a modal in a shadow root with a registered drop target opens. The ghost moves inside that modal. Unregister the root's last drop target while the modal stays open, then close the modal without changing the rest of the document. The root was kept in seen for fallback mounting, but its observer was disconnected, so the close goes unnoticed and the ghost stays hidden inside the closed dialog. This root already holds the mounted ghost and can be watched directly without scanning unrelated roots.
- evidence: read
- severity: low
- fix: src/react/dnd/overlayMount.ts
- size: function
- cause: mount root stops being observed before the ghost leaves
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
