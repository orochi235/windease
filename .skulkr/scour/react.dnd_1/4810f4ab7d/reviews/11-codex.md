## A boxless DragHandle loses its touch drag to page scrolling
- where: src/react/dnd/DragHandle.tsx:59 (DragHandle)
- scenario: Set the public style prop to `{ display: 'contents' }` on a handle around an ordinary title label in a vertically scrollable page. The label's pointerdown bubbles to the handle, but the boxless wrapper cannot apply its `touch-action: none` to that touch. A finger swipe scrolls and cancels the press instead of dragging as the default touch mode promises.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: applying touch-action to a wrapper with no box
- confidence: sure

## Default rejection cursor does not reach shadow-root drop targets
- where: src/react/dnd/DragProvider.tsx:155 (DragOverlayPortal)
- scenario: Drag over a registered target inside an open shadow root whose internal card sets `cursor: pointer`. Reject the drop with `lock.accept`. The overlay reports rejection, but the pointer stays a hand because the document stylesheet cannot select the card.
- evidence: read
- severity: low
- fix:
- size: function
- cause: document stylesheet cannot reach shadow contents
- confidence: sure

## Hiding a DragProvider through Suspense leaves its active drag running
- where: src/react/dnd/DragProvider.tsx:123 (DragProvider)
- scenario: Start a drag inside an already visible Suspense boundary that contains the provider. A synchronous update suspends the boundary and shows its fallback while the pointer is held. React hides the content and cleans up layout effects while keeping the provider's passive effect mounted. The hidden provider retains its drag and document-level input bindings, including selection suppression and pointer capture, while the fallback is displayed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: gesture teardown only in a passive effect
- confidence: sure

## A canceled drag can retain release listeners after the pointer leaves its iframe
- where: src/react/dnd/pointerDrag.ts:266 (trackPress)
- scenario: Drag from a handle in a same-origin iframe and have a drag-state subscriber cancel on a rejected hover. Move the mouse outside the iframe and release without changing focus. Capture was already released, so pointerup occurs in the parent document. The iframe keeps the canceled press's release, mouseup, blur, and pointerdown listeners until a matching press or blur happens there. Cleanup needs a bound when the release never reaches the original window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release-only cleanup after releasing pointer capture
- confidence: sure

## Native drag suppression misses a draggable ancestor of the grip
- where: src/react/dnd/pointerDrag.ts:156 (trackPress)
- scenario: In WebKit, put a working DragHandle inside a host's explicitly draggable list item and press the grip. A native dragstart on the list item originates above the grip, so the window guard allows it even though the handle owns the initiating press. The native drag can take over input and strand the Windease drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native drag source checked only as a grip descendant
- confidence: sure

## A locked nested grip in a shadow root can start the outer pane's drag
- where: src/react/dnd/useDragHandle.ts:55 (ownsPress)
- scenario: Put a web component inside an explicit DragHandle and mount a second React tree containing a locked DragHandle in the component's open shadow root. Press the inner grip and move past the outer threshold. The outer React root sees the retargeted shadow host and `closest` cannot find the inner grip, so the outer pane starts dragging. A locked nested grip is supposed to reserve presses in its own region.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership uses the retargeted element instead of the composed press path
- confidence: sure

## A claimed finger can block the other finger's scrolling
- where: src/react/dnd/pointerDrag.ts:377 (trackPress)
- scenario: Arm a hold on a draggable row, place another finger on a scrollable area in the same window, and move both fingers in one browser touch sample. When both identifiers appear in that touchmove's changedTouches, the window guard cancels the whole event because it contains the armed touch. The second finger loses the scroll the hold mode promises to leave available.
- evidence: read
- severity: low
- fix: src/dnd/touchHold-dom.ts
- size: design
- cause: claiming one touch by canceling an event shared by multiple touches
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
