## Percentage gaps between wrapped rows can select the wrong insertion seam
- where: src/react/dnd/flowSeams.ts:151 (flowDirection)
- scenario: A 400px-tall DOM-backed grid has two rows of panes and row-gap: 10%. A pointer near the first row's leading edge, 15px down into the 40px gap, should select the seam before row two. The computed 10% is parsed as 10px, so seamInLines treats the gap as stretched space and selects the seam before the first pane of row one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: percentage gap read as pixels
- confidence: sure

## A partly clipped handle can be mistaken for a handle blocked by a modal
- where: src/react/dnd/pointerDrag.ts:169 (watchModals)
- scenario: A full-viewport workspace contains an inset scrolling pane with a grip scrolled mostly out of view. Press the part of the grip that is still visible. If the center of its unclipped bounding rect lies over the workspace background, that center and the viewport corners all hit the workspace ancestor. The closed-modal heuristic refuses the drag even though no dialog is open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport corner hits treated as evidence of a closed modal
- confidence: sure

## Resizing a turned container during a preview misprojects its nested drop targets
- where: src/react/dnd/paneGeometry.ts:91 (childPointsIn)
- scenario: A strip holds a 45-degree turned group with an inner drop target near one end. A splice preview narrows the group's drawn width while its undisplaced width stays larger. The mapping scales the pointer's offsets along the parent's axes, although the width change acts along the turned group's own axis. Near an inner target edge, the projected point can leave the drawn target and send the hover to the outer strip instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anisotropic resize applied in the unrotated coordinate frame
- confidence: sure

## A popover-mounted ghost retains every top-layer element opened during its drag
- where: src/react/dnd/overlayMount.ts:105 (useOverlayMount)
- scenario: During a long-lived drag with showPopover available, an app repeatedly mounts, opens and removes fresh notification popovers or dialogs. Each opening leaves the element in observed, which holds its detached subtree. Pruning runs only in resolveMount, which respond bypasses on the popover path. The retained list grows until the drag ends.
- evidence: read
- severity: low
- fix:
- size: function
- cause: top-layer history pruned only on the fallback path
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/flowSeams.ts
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/paneGeometry.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 4 findings, files read: 11 -->
