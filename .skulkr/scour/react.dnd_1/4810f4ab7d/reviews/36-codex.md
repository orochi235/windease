## The default drag chip can clip against classic viewport scrollbars
- where: src/react/dnd/defaultDragOverlay.tsx:23 (centerWithin)
- scenario: On a scrollable page with a classic 17px vertical scrollbar, drag a long-titled pane to the right edge. With root overflow set to auto, 100vw includes the scrollbar, so the chip's right edge can land 9px past the content viewport despite the intended 8px inset. The same calculation uses 100vh at a horizontal scrollbar.
- evidence: read
- severity: low
- size: function
- cause: viewport units include classic scrollbar gutters
- confidence: sure

## Overlay mounts retain detached shadow trees for the rest of a drag
- where: src/react/dnd/overlayMount.ts:88 (useOverlayMount)
- scenario: Keep a drag active on a scrolling virtualized board that mounts drop targets inside shadow-rooted widgets as they come into view. When each widget unmounts and its drag shadow is removed, its root and detached subtree remain strongly referenced in seen. Retained trees grow with every distinct widget visited during the gesture, even on the popover path where seen is never consulted after insertion.
- evidence: read
- severity: low
- size: function
- cause: removed roots remain in drag-lifetime set
- confidence: sure

## The fallback ghost can move behind the frontmost remaining modal
- where: src/react/dnd/overlayMount.ts:135 (fallback)
- scenario: In a browser without showPopover, put sibling dialogs A, B and C in that DOM order and open them in order B, A, C before starting a drag from C. enterUnseen recognizes C but puts A below B using DOM order. Close C during the drag with the pointer over A. The fallback moves the ghost into B, which is underneath A, because it only consults the point hit when its recorded top is absent or is not a modal.
- evidence: read
- severity: low
- size: function
- cause: guessed order survives removal of the known top modal
- confidence: sure

## Replacing a pressed icon aborts the drag from a grip that stays mounted
- where: src/react/dnd/pointerDrag.ts:70 (currentGripPath)
- scenario: Render a keyed icon inside a DragHandle and switch it to a differently keyed pressed icon in the icon's onPointerDown. The press starts on the old icon, then the next move reaches the drag threshold with the same node and visible grip. The detached icon makes currentGripPath return false before gripShows can accept the still-visible grip, so the drag does not start despite the intended support for icon swaps in gripShows.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: function
- cause: ownership recheck requires the original leaf to stay connected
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

<!-- done: 4 findings, files read: 8 -->
