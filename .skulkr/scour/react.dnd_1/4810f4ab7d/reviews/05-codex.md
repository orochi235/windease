## A mounted handle can start a drag after the pressed content leaves it
- where: src/react/dnd/useDragHandle.ts:114 (useDragHandle)
- scenario: Press a title inside a handle, then have the app replace that title with another element while keeping the same handle and node mounted. Move past the threshold or wait out a touch hold. The window tracker starts a drag from the removed title, even though the grip no longer owns the original press. The declarative reorder path rechecks the original target against the current grip before it starts.
- evidence: read
- severity: medium
- fix: none outside the file above
- size: function
- cause: pending press rechecks the wrapper and store but skips its target
- confidence: sure

## An unlocked-looking handle blocks a nested native drag even when it refused the press
- where: src/react/dnd/useDragHandle.ts:137 (useDragHandle)
- scenario: Render a grip containing a draggable link before its node is visible, or after the app hides the node while keeping the grip mounted. A mouse press on that link cannot start a Windease drag because the visibility check returns early, yet its native dragstart is canceled. Native drags only need suppression while the grip is handling the press.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: native cancellation tests element ownership only
- confidence: sure

## The default drag ghost adds a duplicate title to the accessibility tree
- where: src/react/dnd/defaultDragOverlay.tsx:62 (defaultDragOverlay)
- scenario: Drag a pane with a title while its original chrome stays mounted. The visual ghost portals another copy of the title under the document body and exposes that transient text to assistive technology. The default ghost is decorative and should leave the pane's accessible title as the sole copy.
- evidence: read
- severity: low
- fix: none outside the file above
- size: line
- cause: decorative overlay is missing aria-hidden
- confidence: sure

## A press can lose its release when it crosses into an iframe before reaching the threshold
- where: src/react/dnd/pointerDrag.ts:220 (trackPress)
- scenario: Place a grip beside an embedded iframe and press it near the boundary. Move directly into the frame before a move in the grip's window crosses the threshold, then release inside the frame. The pending tracker listens only in the original window and captures the mouse only after begin, so it can miss both the drag motion and the release. If the window stays focused, the press remains registered until another relevant event reaches it.
- evidence: read
- severity: medium
- fix: none outside the file above
- size: function
- cause: mouse capture starts after threshold crossing
- confidence: likely

## A new touch can let the preceding drag's delayed click through
- where: src/react/dnd/pointerDrag.ts:97 (swallowNextClick)
- scenario: On a browser that delivers a delayed touch click, drag from a button and release over it, then touch elsewhere before the release click arrives. The unrelated pointerdown removes the click filter, so the first drag can activate the button. The existing touch click filter already has a pointer ID and coordinate check to distinguish the two touches.
- evidence: read
- severity: medium
- fix: none outside the file above
- size: function
- cause: all pointerdowns discard the pending touch click filter
- confidence: sure

## A start subscriber can replace a drag with the same node and let the old pointer drive it
- where: src/react/dnd/pointerDrag.ts:216 (trackPress)
- scenario: A consumer subscribes to the controller to hand a pointer-started drag over to its imperative UI. On the first start notification it cancels and immediately starts a fresh drag for the same node. The guard sees the same draggingId after tryBegin returns and claims the replacement. Moving and releasing the old pointer can now hover and drop the fresh drag.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: node ID is used as the drag session identity
- confidence: sure

## A synchronous start veto leaves the ensuing release click unsuppressed
- where: src/react/dnd/pointerDrag.ts:216 (trackPress)
- scenario: Give a button a drag grip and subscribe to cancel drags when the app enters a busy state. The listener cancels during the controller's synchronous start notification after the pointer crosses the threshold. The press tracker then treats the gesture as if it never began and discards its release listener. Releasing on the button can invoke its click action, even though crossing the threshold already converted the press into a drag.
- evidence: read
- severity: medium
- fix: none outside the file above
- size: function
- cause: start attempt and still-active session share a boolean result
- confidence: sure

## The drag ghost disappears behind a modal dialog
- where: src/react/dnd/DragProvider.tsx:164 (DragOverlayPortal)
- scenario: Mount a Windease workspace inside a native dialog opened with showModal(), then drag within it. The controller can track the drag, but the ghost portals to document.body behind the dialog and its backdrop in the browser's top layer. The ghost should remain visible over the workspace during the gesture.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: the portal loses the drag source's top-layer ancestor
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
