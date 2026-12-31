## The default drag ghost clips at a classic scrollbar
- where: src/react/dnd/defaultDragOverlay.tsx:23 (centerWithin)
- scenario: Drag a pane with a long title to the right edge of a document with a 15px classic vertical scrollbar. The clamp puts the chip's right edge 8px inside 100vw, which includes the scrollbar when overflow is automatic on the root. The last 7px of the chip end up outside the visible content viewport instead of leaving an 8px gutter. The same viewport unit also overstates the maximum chip width.
- evidence: read
- severity: low
- size: function
- cause: CSS viewport units include space occupied by automatically shown classic scrollbars
- confidence: sure

## A delayed drag click can trade places with the next tap
- where: src/react/dnd/pointerDrag.ts:161 (swallowNextClick)
- scenario: On a touch browser reporting a delayed compatibility click as a MouseEvent without pointerId, release a drag and quickly tap the same location with a new touch. If the drag's click arrives after the later pointerup but before that tap's click, the guard assigns the earlier click to the later tap and lets it activate the control. It then swallows the actual tap click. The drag click should be consumed and the tap should activate its own target.
- evidence: read
- severity: medium
- size: function
- cause: later releases are matched before the original drag using coordinates and input type alone
- confidence: sure

## An explicit grip can drag a same-ID pane from a different store
- where: src/react/dnd/useDragHandle.ts:151 (useDragHandle)
- scenario: Mount an independent store's Provider inside an existing DragProvider, and give both stores a visible member named p. A DragHandle for the inner p passes visibility, parent and lock checks against the inner store, then starts the outer controller's drag of the outer p. The grip should use a controller for its own store or report the provider mismatch.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/DragProvider.tsx
- size: design
- cause: store and controller contexts are resolved independently
- confidence: sure

## A pending explicit drag can start behind a newly opened modal
- where: src/react/dnd/useDragHandle.ts:164 (useDragHandle)
- scenario: Press a grip and open a modal from the press handler or while a touch hold is waiting. The original DOM path and store state are still valid, and gripShows checks CSS visibility and explicit inert attributes. Native modal inertness is implicit, so a subsequent window pointermove or the hold timer can start dragging the background pane behind the modal. The pending press should be refused once the modal makes the grip inert.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/react/focus/domFocusAdapter.ts
- size: function
- cause: grip visibility omits native modal inertness
- confidence: likely

## The fallback drag ghost disappears in fullscreen video
- where: src/react/dnd/overlayMount.ts:141 (useOverlayMount)
- scenario: In a browser without showPopover, let a video element enter fullscreen during a drag. The fullscreenchange handler reparents the existing portal host into the video. Playing video is a replaced element and does not render the portal's children, so the drag continues with no visible ghost. The fallback needs a fullscreen mount that can render the ghost.
- evidence: read
- severity: low
- size: design
- cause: the fallback assumes every fullscreen element renders arbitrary DOM descendants
- confidence: sure

## Stopping fullscreenchange propagation can leave the ghost under fullscreen content
- where: src/react/dnd/overlayMount.ts:228 (useOverlayMount)
- scenario: During a drag, an embedded player enters fullscreen and stops its fullscreenchange event from bubbling to the rest of the app. The document listener runs only in the bubble phase, so the manual popover stays under the new fullscreen entry or the fallback stays mounted outside it. A capture listener can detect the change before the player stops propagation.
- evidence: read
- severity: low
- size: line
- cause: fullscreen tracking relies on bubbling through consumer event handlers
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

