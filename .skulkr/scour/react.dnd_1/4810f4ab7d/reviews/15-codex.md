## The fallback drag overlay disappears when its modal is removed
- where: src/react/dnd/DragProvider.tsx:270 (useOverlayMount)
- scenario: In a host without the Popover API, start a drag inside a modal and let the app unmount the dialog while keeping the DragProvider mounted. The active drag survives removal of its grip, but the portal host leaves the document with the dialog. The observer only watches changes to the open attribute, so the ghost remains detached for the rest of the drag instead of moving back to the document body.
- evidence: read
- severity: medium
- size: function
- cause: overlay parent removal is unobserved
- confidence: sure

## A pending drag uses the previous threshold after DragProvider updates it
- where: src/react/dnd/useDragHandle.ts:95 (useDragHandle)
- scenario: Press an explicit handle with dragThreshold={4}, then switch the same DragProvider to dragThreshold={20} before moving. A 5 px move still starts the drag because the layout cleanup keeps the pending press and trackPress closed over 4. The same stale configuration applies if a pending hold's delay or slop changes. The pending press needs to be invalidated or reevaluated against the current configuration.
- evidence: read
- severity: low
- size: line
- cause: pending press cleanup omits gesture timing
- confidence: sure

## A transformed modal offsets the fallback ghost from the pointer
- where: src/react/dnd/DragProvider.tsx:229 (useOverlayMount)
- scenario: In a browser using the modal fallback, drag a pane inside a dialog with transform: translate(20px, 0), such as a dialog with a slide transition. The fallback portals inside the transformed dialog, which becomes the containing block of the fixed-position ghost. The default renderer still uses raw viewport clientX and clientY, so the chip appears at the dialog's origin plus the pointer coordinates instead of under the pointer. Custom renderers following the documented viewport-coordinate contract receive the same mismatched coordinate space.
- evidence: read
- severity: medium
- size: design
- cause: fallback changes the fixed-position containing block
- confidence: sure

## Default drag cursor feedback skips closed shadow roots already known to the controller
- where: src/react/dnd/DragProvider.tsx:161 (DragOverlayPortal)
- scenario: Mount a DragHandle and an accepting or rejecting drop target in a custom element's closed shadow root, with an internal cursor: grab or cursor: pointer rule. The controller discovers the root from the grip and registered target elements, but the default overlay discards that root when applying its drag cursor rules. The document's universal rule cannot select the internal elements, so their own cursor rules stay in force while dragging, including over rejected targets.
- evidence: read
- severity: low
- size: line
- cause: cursor rule excludes known closed roots
- confidence: sure

## The modal fallback can return the ghost to a covered dialog
- where: src/react/dnd/DragProvider.tsx:275 (useOverlayMount)
- scenario: With the fallback active, start dragging in dialog A, and let the app open dialog B over it. The observer correctly moves the ghost into B. Next, dismiss an unrelated open nonmodal dialog programmatically while A and B are still open. Its open mutation calls fallback with no newly opened modal, so fallback selects the drag source's ancestor A even though B is still on top. The ghost moves back underneath B instead of staying above it.
- evidence: read
- severity: low
- size: function
- cause: fallback selection discards the current top modal
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 5 findings, files read: 7 -->
