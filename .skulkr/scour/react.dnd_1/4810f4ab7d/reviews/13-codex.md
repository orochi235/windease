## A boxless drag handle cannot claim a touch
- where: src/react/dnd/DragHandle.tsx:59 (DragHandle)
- scenario: Give a title-bar handle `style={{ display: 'contents' }}` so the title and controls still participate directly in the enclosing grid. The wrapper remains a valid mouse source through event bubbling, but its inline `touch-action: none` applies to no box. A finger moving along the scrollable axis starts scrolling and cancels the pointer instead of dragging by default.
- evidence: read
- severity: medium
- size: design
- cause: touch-action declared on a boxless wrapper
- confidence: sure

## Nested shadow-root grips lose their ownership boundary
- where: src/react/dnd/useDragHandle.ts:55 (ownsPress)
- scenario: Place a custom element inside an outer default DragHandle and mount an inner hold-to-drag handle in the element's open shadow root under the same controller. On touch, the inner grip starts its hold timer, while the outer React listener sees the retargeted shadow host. The outer grip sees no inner marker and begins at four pixels of movement, dragging the outer node before the inner hold can arm. A nested light-DOM grip blocks the outer press.
- evidence: read
- severity: low
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: function
- cause: ownership lookup starts at retargeted event target
- confidence: likely

## Resizing a seam inside an explicit handle also starts a node drag
- where: src/react/dnd/useDragHandle.ts:55 (ownsPress)
- scenario: Use a full-card DragHandle around a recursive pane's inner Container with affordances. Press and pull its resize seam more than four pixels. AffordanceHandle starts resizing and lets pointerdown bubble. The explicit grip accepts the same press and takes pointer capture on the document element once it crosses the threshold, interrupting the resize and offering the outer pane for drop. The reorder source and preset whole-pane grip both exempt these seam elements.
- evidence: read
- severity: medium
- size: function
- cause: explicit grip ownership ignores affordance markers
- confidence: sure

## A removed hook binding can start a drag from a pending press
- where: src/react/dnd/useDragHandle.ts:120 (canBegin)
- scenario: Keep a panel's title button and drag-icon button mounted and move the result of one useDragHandle call from the title to the icon when the title enters edit mode. If a touch was already waiting on the title for the hold delay, the title is still connected and ownsPress succeeds with no drag-handle marker. The hold starts a drag after the title has ceased to be a drag source.
- evidence: read
- severity: low
- size: function
- cause: pending ownership check permits a missing grip marker
- confidence: sure

## Native dragging can take over from a grip inside a draggable ancestor
- where: src/react/dnd/pointerDrag.ts:149 (suppressNativeDrag)
- scenario: Spread useDragHandle on a span inside a linked card whose anchor also supports browser link dragging. Press the span and pull. The browser dispatches dragstart on the anchor, so the event path omits the span and the span does not contain the native source. The tracker lets the native drag take over an already claimed press, interrupting the node drag.
- evidence: read
- severity: low
- size: function
- cause: native source check excludes ancestors of the bound grip
- confidence: sure

## Delayed touch compatibility mouseup can commit an unrelated mouse drag
- where: src/react/dnd/pointerDrag.ts:51 (watchPrimaryMouseUp)
- scenario: On a hybrid touch and mouse device, hold the mouse button during a node drag and tap elsewhere with a finger. In a browser that delays tap compatibility events and exposes neither pointerType nor sourceCapabilities on mouseup, the synthesized button-0 mouseup can arrive outside the 64 ms touch filter. The tracker drops the mouse's node at the tap coordinates while its primary button is still down.
- evidence: read
- severity: low
- size: function
- cause: timed compatibility event filter ignores the initiating mouse's button state
- confidence: likely

## Changing creation defaults cancels an unrelated in-flight reorder
- where: src/react/dnd/DragProvider.tsx:86 (DragProvider)
- scenario: Use a responsive stackConfig.headerSize that changes when a sidebar opens on hover during a drag. Even for a drop that only reorders children of an existing strip, changing that header size creates a new controller and cleanup cancels the old drag. The new controller has no press to finish when the user releases.
- evidence: read
- severity: medium
- size: design
- cause: creation defaults are part of the drag controller's identity
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 7 findings, files read: 7 -->
