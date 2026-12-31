## Removing the fallback overlay’s modal disconnects the ghost for the rest of the drag
- where: src/react/dnd/DragProvider.tsx:264 (useOverlayMount)
- scenario: In a browser without the Popover API, start a drag in a modal dialog, then unmount the dialog while the drag is active. The overlay host is a child of the dialog and leaves the document with it. The observer watches only the open attribute, so removing the dialog without closing it first leaves the portal rendering into a detached host. The ghost should return to the remaining active surface.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: fallback ignores modal removal
- confidence: sure

## The fallback overlay disappears when an element enters fullscreen
- where: src/react/dnd/DragProvider.tsx:299 (useOverlayMount)
- scenario: In a browser without the Popover API, start dragging inside an element that is fullscreen, such as an editor opened fullscreen by a toolbar button. The fallback appends the ghost to the body outside the fullscreen element, which is painted above it. Entering fullscreen during the drag has the same result because the fullscreen listener only calls the popover path. The ghost should appear above the fullscreen editor.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: fallback ignores fullscreen
- confidence: sure

## A mouse click during a pending touch hold replaces the held touch
- where: src/react/dnd/useDragHandle.ts:120 (useDragHandle)
- scenario: On a touchscreen laptop, hold a finger on a touchScroll='hold' grip and press the mouse on the same grip before the hold delay ends. blocksTouch only excludes another touch, so the mouse press disposes the first press and clears its timer. Even when the mouse stays within the drag threshold and simply clicks, the original finger can never arm or drag. The pending touch should keep ownership until it releases, scrolls or cancels.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts, src/react/dnd/useReorderSources.ts
- size: function
- cause: pending ownership protects against touch only
- confidence: sure

## A transformed modal offsets the ghost from the pointer in the fallback overlay
- where: src/react/dnd/DragProvider.tsx:228 (useOverlayMount)
- scenario: In a browser without the Popover API, drag inside a modal positioned with transform: translate(-50%, -50%). The fallback mounts a fixed host under that modal. The modal's transform establishes a containing block for the fixed overlay, while defaultDragOverlay sets left and top to viewport coordinates. The chip is displaced by the modal's viewport offset and should stay under the cursor.
- evidence: read
- severity: low
- fix: src/react/dnd/defaultDragOverlay.tsx
- size: design
- cause: viewport coordinates used inside a transformed containing block
- confidence: sure

## The default cursor stays unchanged inside a closed shadow grip
- where: src/react/dnd/DragProvider.tsx:160 (DragOverlayPortal)
- scenario: Mount a drag grip styled with cursor: grab in an app-owned closed ShadowRoot and start a mouse drag there. The controller reports the source root, but the overlay skips it and the document's wildcard cursor rule cannot cross the shadow boundary. The grip can keep its idle cursor even after the overlay turns red. It should show the same grabbing or rejection cursor as an equivalent grip in an open root.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: cursor styles exclude closed roots already known to the controller
- confidence: sure

## An outer grip can steal a hold gesture from a grip in a closed shadow tree
- where: src/react/dnd/useDragHandle.ts:54 (ownsPress)
- scenario: Render a touchScroll='hold' grip in a separate React root inside a closed shadow host and place that host inside another DragHandle that also allows scrolling, with dragThreshold={0}. A touch on the inner grip starts its hold timer. When the same pointerdown reaches the outer React root, the closed boundary hides the inner grip marker, so the outer grip sees a press on its own child host and immediately starts a drag of the outer node. The inner grip should own the press.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts, src/react/dnd/useReorderSources.ts
- size: design
- cause: nested ownership inferred only from the visible composed ancestry
- confidence: likely

## Two active drag overlays repeatedly reopen each other’s popovers
- where: src/react/dnd/DragProvider.tsx:253 (useOverlayMount)
- scenario: Start independent drags under two DragProviders in the same document, for example a mouse drag in one surface and a touch hold in another. Both overlay hosts are manual popovers. Each host's open toggle looks like an external popover opening to the other host, which responds by hiding and showing itself. That queues another open toggle and sends the other host through the same cycle until a drag ends. Two active overlays should coexist without repeatedly reordering the top layer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the toggle handler excludes only its own drag popover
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
