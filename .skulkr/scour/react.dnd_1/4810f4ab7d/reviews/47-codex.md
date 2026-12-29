## Closing a modal in a former drop target's shadow root leaves the fallback ghost hidden
- where: src/react/dnd/overlayMount.ts:269 (useOverlayMount)
- scenario: In the fallback, open a modal in a registered target's shadow root during a drag so the ghost mounts inside it. Unregister the drop target while keeping the root and modal connected, as when acceptsDrops is turned off. The root remains in seen and the modal still holds the ghost, but its observer is removed. Closing that modal only mutates the now-unwatched root, so the ghost stays inside the closed dialog until an unrelated mutation or fullscreen event triggers a remount.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: fallback mount candidates outlive their mutation subscriptions
- confidence: sure

## A native drag of previously selected text can strand a drag-handle press
- where: src/react/dnd/pointerDrag.ts:364 (trackPress)
- scenario: Select text across sibling content and a drag handle, then press the selected text inside the handle in a browser that reports the selection's dragstart on the other selected element. The window listener sees the event but rejects its target as unrelated to the press ancestry. The native drag takes over and can cut off pointermove, pointerup and pointercancel on WebKit, leaving the Windease press or drag outstanding.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: native selection drags are filtered by element ancestry
- confidence: likely

## An emptied display-contents handle can still start a drag
- where: src/react/dnd/pointerDrag.ts:98 (gripShows)
- scenario: Press the icon in a documented display-contents DragHandle, then let an asynchronous update remove the icon and leave the mounted grip empty before crossing the threshold. currentGripPath ignores the detached icon and gripShows accepts the still-connected wrapper with display: contents. Moving the pointer now starts a drag even though the grip has neither a box nor any rendered content to hold.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: boxless wrapper counts as visible without rendered children
- confidence: sure

## A delayed fullscreen event can put the fallback ghost behind a newer modal
- where: src/react/dnd/overlayMount.ts:211 (useOverlayMount)
- scenario: With the fallback active, fullscreen a section during a drag and open a dialog inside it after the fullscreen request resolves but before fullscreenchange is delivered. The mutation observer records the dialog first. The fullscreen handler then appends the section to observed as if it entered after the dialog. frontLayer trusts that list ahead of the hit under the pointer and moves the ghost into the section, below the newer dialog and its backdrop.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: delivery order stands in for top-layer entry order
- confidence: likely

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 4 findings, files read: 9 -->
