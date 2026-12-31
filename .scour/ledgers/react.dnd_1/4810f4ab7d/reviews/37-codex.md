## The default drag ghost can extend under a classic viewport scrollbar
- where: src/react/dnd/defaultDragOverlay.tsx:71 (defaultDragOverlay)
- scenario: On a scrolling page with a classic 17px vertical scrollbar, drag to the right edge of the content. The chip clamps its right edge to 8px inside 100vw, which includes the scrollbar gutter, leaving up to 9px of the chip beyond the visible content instead of the intended 8px gap.
- evidence: read
- severity: low
- fix: src/react/dnd/DragProvider.tsx
- size: function
- cause: viewport units include the scrollbar gutter
- confidence: sure

## A child layout effect can drop with stale stack or split creation config
- where: src/react/dnd/DragProvider.tsx:98 (DragProvider)
- scenario: During a drag, change the provider's splitConfig gap and commit the drop from a descendant useLayoutEffect responding to the same update through useDragController().drop(). Descendant layout effects run first, so the drop creates the split with the previous gap even though the render that triggered it supplied the new config. The same applies to stackConfig and headerSize.
- evidence: read
- severity: low
- fix:
- size: function
- cause: creation config committed after descendant layout effects
- confidence: sure

## Replacing the pressed icon cancels a pending drag on a surviving grip
- where: src/react/dnd/useDragHandle.ts:160 (useDragHandle)
- scenario: Press the icon in a title-bar grip whose React children replace that icon on pointerdown, for example to show a pressed state. The grip stays mounted and visible and still owns the same pane. Moving past the threshold or completing a touch hold refuses the drag because the captured icon is disconnected, before gripShows can accept the surviving grip as its comment describes.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/react/dnd/useReorderSources.ts
- size: function
- cause: ownership requires every element of the original hit path to survive
- confidence: sure

## The drag release guard can consume an unrelated legacy click after overlapping presses
- where: src/react/dnd/pointerDrag.ts:136 (swallowNextClick)
- scenario: On a touch laptop with legacy MouseEvent clicks lacking sourceCapabilities, start a mouse press on a control while a touch drag is still active. Release the touch at that control, then release the mouse within 4px and within 500ms. The mouse press preceded the click guard, so its release never enters laterReleases. The guard swallows the control's mouse click even if the touch drag produces no click.
- evidence: read
- severity: low
- fix:
- size: design
- cause: click disambiguation only tracks presses begun after the drag releases
- confidence: likely

## The fallback ghost drifts off the cursor under a perspective transform
- where: src/react/dnd/overlayMount.ts:57 (alignFallback)
- scenario: In a browser without showPopover, drag inside a modal styled with transform: perspective(600px) rotateY(25deg). The fallback host uses an affine inverse that discards the perspective terms. The ghost's screen position still changes nonlinearly with its CSS left coordinate, so it drifts away from the pointer even over the unclipped interior of the modal.
- evidence: read
- severity: low
- fix: src/element-frame.ts, src/view-dom.ts
- size: design
- cause: affine correction of a projective transform
- confidence: sure

## The overlay retains disconnected shadow trees for the duration of a drag
- where: src/react/dnd/overlayMount.ts:88 (useOverlayMount)
- scenario: Keep dragging while autoscroll advances a virtualized list whose registered drop targets live in shadow roots. As rows unmount and fresh rows mount, the drag controller removes and adds their roots, but the overlay's seen set retains every old root and its subtree. Even on the popover path, which never consults seen, retention grows with all rows visited despite a fixed number of mounted rows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strong references to retired roots are never pruned
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 6 findings, files read: 8 -->
