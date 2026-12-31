## The fallback overlay clips at a transformed modal's edges
- where: src/react/dnd/DragProvider.tsx:279 (useOverlayMount)
- scenario: In the no-Popover fallback, start a drag inside a centered modal styled with a transform for its entrance animation and overflow: hidden for rounded corners. Drag the captured pointer across the modal edge. The ghost is clipped by the modal even though the pointer drag continues and the ghost is supposed to follow it. The inverse transform corrects coordinates but cannot escape clipping by the fixed-position containing block.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: fallback overlay mounted inside its clipping containing block
- confidence: sure

## A popover in a separate shadow root can cover the drag ghost
- where: src/react/dnd/DragProvider.tsx:345 (useOverlayMount)
- scenario: Start dragging between light-DOM panes, then let a separate web component open its native popover over the pointer while the drag continues. The popover's non-composed toggle stays in that component's shadow root. The overlay listens on the document and on roots containing a drag source or target, so it never raises the ghost above this newer top-layer element.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: top-layer tracking limited to registered drag roots
- confidence: sure

## Detached dialogs accumulate for the duration of a fallback drag
- where: src/react/dnd/DragProvider.tsx:330 (useOverlayMount)
- scenario: While a drag is active in the no-Popover fallback, allow an app to mount a modal with showModal() and dismiss it by unmounting it, as React commonly does. Opening adds the element to openedModals. The removal mutation names the parent as its target, so the dialog stays in the list with its subtree retained. Repeating this grows the list and the fallback scan until the drag ends.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: modal bookkeeping only removes entries on dialog attribute changes
- confidence: sure

## An unpublished show enables the drag before the grip can claim touch
- where: src/react/dnd/useDragHandle.ts:151 (useDragHandle)
- scenario: Keep an external DragHandle for a member mounted and call showNode on a throttled store whose lifecycle publication is delayed. Before publication, a mouse press on the handle can drag because onPointerDown checks truth. The same press and swipe by touch can scroll and cancel the pending drag because the hook is still returning the unavailable props, so DragHandle supplies no touch-action: none. The hold variant likewise has no mounted touch guard at the start of that press.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: truth-based press admission with published-state grip setup
- confidence: sure

## A pen release can hide the primary mouse release in a chord
- where: src/react/dnd/pointerDrag.ts:124 (watchPrimaryMouseUp)
- scenario: On a device with mouse and pen, start a mouse drag and hold the secondary button too. Lift the pen near the mouse cursor, then release the primary mouse button within 64ms. The pen heuristic filters out even a positively identified mouse mouseup at that point. Because the secondary button is still held, there is no matching pointerup either. The drag stays active instead of dropping at primary release, and can cancel when the remaining button is released.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: pen deduplication ignores positive mouse identification
- confidence: likely

## Closing the top modal can move the fallback ghost behind the next modal
- where: src/react/dnd/DragProvider.tsx:274 (useOverlayMount)
- scenario: In the no-Popover fallback, put three sibling dialogs in DOM order C, B, A. Open them with showModal() in order A, B, C, and start the drag in C. Close C while the pointer is held. B is now the top modal, but the observer has no opening history from before the drag, the source has no usable modal ancestor, and the document scan chooses A because it comes last. A and the ghost are behind B's backdrop.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: document order used as modal top-layer order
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
