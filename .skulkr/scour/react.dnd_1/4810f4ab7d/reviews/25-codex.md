## A mouse on another grip can preempt a pending touch hold
- where: src/react/dnd/useDragHandle.ts:112 (useDragHandle.onPointerDown)
- scenario: On a touchscreen laptop, hold a finger on one touchScroll="hold" grip and press and drag with a mouse on another grip under the same DragProvider before the hold delay expires. The mouse can start a drag because its grip has a different press ref and the controller is still idle. The touch hold is then refused. Pressing the mouse on the original grip instead preserves the hold, as covered by the explicit grip test.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts, src/react/dnd/useReorderSources.ts
- size: design
- cause: pending press ownership scoped to the grip
- confidence: sure

## A released grip retains its old pressed descendants
- where: src/react/dnd/useDragHandle.ts:127 (useDragHandle.onPointerDown)
- scenario: Click a button inside a long-lived DragHandle, then replace the handle's children with a different view while leaving the handle mounted. The released press stops its listeners, but press.current still holds its closures, which capture the button, the old DOM path and the source record. The detached content stays reachable until another eligible press or effect cleanup.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: completed press remains in owner ref
- confidence: sure

## The overlay fallback can mount under a dialog covered by another modal
- where: src/react/dnd/DragProvider.tsx:257 (useOverlayMount.fallback)
- scenario: In a browser using the non-popover path, open two modal dialogs before starting a drag, with the topmost modal earlier in DOM order. Start the drag from the top modal with useDragController().tryBegin(id). There is no recorded grip or modal history, so the fallback picks the last modal in document order and places the ghost behind the top modal's backdrop.
- evidence: read
- severity: low
- size: design
- cause: document order used as top-layer order
- confidence: sure

## A transformed scrollable modal clips the fallback drag ghost
- where: src/react/dnd/DragProvider.tsx:276 (useOverlayMount.fallback)
- scenario: In a browser using the non-popover path, drag out of a modal dialog styled with transform: translate(...) and overflow: auto. The fallback puts the host inside the modal. The transform makes the modal the fixed containing block and its overflow clips the host, so the ghost disappears at the dialog's edges even when the pointer remains in the document and the drag stays active. The inverse matrix corrects coordinates without escaping that clip.
- evidence: read
- severity: low
- size: design
- cause: fixed fallback stays inside its clipping containing block
- confidence: sure

## A later touch can let the earlier drag's delayed click through
- where: src/react/dnd/pointerDrag.ts:155 (swallowNextClick)
- scenario: In a browser that reports touch-generated clicks as MouseEvents without a pointerId, end a touch drag and tap the same spot with another finger before the drag's delayed click arrives. The later tap permanently sets laterTouchReleasedHere for the guard's lifetime. Even after the later tap's legitimate click is delivered, the drag's delayed click passes the same guard and can activate a control at the release point.
- evidence: read
- severity: low
- size: function
- cause: later release flag is never consumed
- confidence: sure

## A pending hold can suppress a keyboard context menu
- where: src/react/dnd/pointerDrag.ts:251 (trackPress.suppressHoldMenu)
- scenario: On a touchscreen laptop, hold a finger near the keyboard context-menu anchor of a focused grip and press the Context Menu key before the hold arms. A keyboard-generated contextmenu with an empty pointerType, button 0 and coordinates near the held point passes the legacy touch heuristic even when its pointerId denotes non-pointer input. The handler prevents the keyboard menu from opening.
- evidence: read
- severity: low
- size: line
- cause: keyboard context menu reaches legacy touch heuristic
- confidence: likely

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 6 findings, files read: 7 -->
