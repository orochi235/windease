## A boxless DragHandle lets the browser cancel a touch drag to scroll
- where: src/react/dnd/DragHandle.tsx:46 (DragHandle)
- scenario: Render a handle with `style={{ display: 'contents' }}` in a scrolling pane to preserve the pane's grid or flex children. A mouse can drag through the wrapper, but the wrapper has no box on which its inline `touch-action: none` can take effect. The inline-grip correction only handles `display: inline`, so an ordinary finger drag can scroll and cancel the pointer before the handle takes it, even though touch scrolling was left off.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: touch policy applied only to the wrapper's box
- confidence: likely

## A drag handle ignores an inner grip behind a shadow boundary
- where: src/react/dnd/useDragHandle.ts:55 (ownsPress)
- scenario: Put a host with an open shadow root inside an outer DragHandle and mount an inner DragHandle for a different member into that root. Give the inner pane `lock.move`. A mouse press on the inner grip should still reserve its region, but the event reaches the outer grip with the shadow host as its target. The outer grip's `closest()` sees only the host and outer markup, so moving the mouse starts dragging the outer pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership checks use the retargeted element instead of the composed event path
- confidence: sure

## Inline touch grips miss display changes driven by container queries
- where: src/react/dnd/DragHandle.tsx:49 (DragHandle)
- scenario: Use a CSS container query to switch a title-bar grip from block to inline when a windease splitter narrows its container. The splitter can resize the query container through layout without changing a class or inline style on the grip's ancestor chain, for example when the query container is a flex item resized by a sibling. No window resize occurs. The handle keeps its old inline-grip marker state and the now ordinary inline element cannot claim a touch drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observing attributes and window size instead of query container size
- confidence: likely

## A pen chord can release a drag started with the mouse
- where: src/react/dnd/pointerDrag.ts:48 (watchPrimaryMouseUp)
- scenario: Keep the mouse button down during a drag and lift a pen tip while its barrel button remains pressed on a browser that emits a plain compatibility mouseup for the tip. The tip's release is a pointermove button transition until the last pen button releases. The mouse fallback only records foreign pointerup events, so it treats the pen's compatibility mouseup as the mouse release and commits at the pen's position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: foreign primary-button transitions are only recognized on pointerup
- confidence: likely

## Releasing outside the window after Escape can strand release listeners
- where: src/react/dnd/pointerDrag.ts:258 (stop)
- scenario: Start a mouse drag, press Escape while holding the button, move out of the document and release over browser chrome without changing window focus. Escape releases pointer capture and removes the move listener but leaves the release watchers. Returning over the document with no buttons held does not clear them. They retain the gesture and its grip even if the grip has since unmounted, until a later matching press or window blur.
- evidence: read
- severity: low
- fix:
- size: function
- cause: canceled-release watchers ignore a buttonless return after capture is released
- confidence: likely

## A whole-pane DragHandle can steal a nested resize gesture
- where: src/react/dnd/useDragHandle.ts:55 (ownsPress)
- scenario: Wrap a group containing a `<Container affordances>` in a DragHandle for that group. Press an inner resize seam and move farther than the drag threshold. The seam begins a resize and captures the pointer, but its press also reaches the explicit grip. The grip treats the seam as its own press, starts moving the group, and transfers capture to the document element. The same seam is excluded by the preset whole-pane grip and the config-driven reorder grip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit grip ownership omits the affordance exclusion
- confidence: sure

## Escape cancels the drag and also dismisses its containing dialog
- where: src/react/dnd/pointerDrag.ts:355 (trackPress)
- scenario: Start dragging a pane inside a native modal dialog, then press Escape to abandon the drag. The window listener cancels the drag but leaves the Escape event's default action enabled, so the browser can also close the modal and discard the surrounding task context.
- evidence: read
- severity: medium
- fix: src/gesture-dom.ts
- size: function
- cause: active drag cancellation does not consume the default Escape action
- confidence: likely

## An ineligible pending hold keeps suppressing the grip's native context menu
- where: src/react/dnd/pointerDrag.ts:167 (suppressHoldMenu)
- scenario: Use a hold grip containing a link, with a provider delay longer than the browser's context-menu hold, and set its node's move lock while the finger is down. The hold can no longer begin, and the rendered grip stops claiming the gesture. Its window listener still prevents the link's context menu until the hold timer fires and refuses the drag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: context-menu listener omits the live eligibility check
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 8 findings, files read: 7 -->
