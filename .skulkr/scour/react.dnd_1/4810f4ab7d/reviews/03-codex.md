## The drag ghost disappears behind a modal dialog
- where: src/react/dnd/DragProvider.tsx:165 (DragOverlayPortal)
- scenario: Open a native dialog with showModal() and render a DragProvider and sortable panes inside it. The drag works, but the provider portals its ghost to document.body, where even the default overlay's z-index cannot paint over the dialog and its top-layer backdrop. The ghost should be visible over the panes being dragged.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/dnd/DragController.ts
- size: function
- cause: overlay portal ignores the source's top-layer ancestor
- confidence: sure

## A restarted drag of the same node inherits the canceled press
- where: src/react/dnd/pointerDrag.ts:218 (trackPress begin)
- scenario: A controller subscriber cancels the newly started drag and immediately calls tryBegin for the same node to switch to an imperative drag, for example after ending a pointer interaction and starting one driven by accessible controls. tryBegin emits synchronously. When the original call returns, trackPress sees the same draggingId, claims capture and attaches its press to the replacement. The original pointer's movement and release can then move or commit the new drag.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: node ID doubles as drag-session identity
- confidence: sure

## A pen drag can lose release when a preview replaces its grip
- where: src/react/dnd/pointerDrag.ts:221 (trackPress begin)
- scenario: Start a pen drag from chrome that a live preview remounts, then move onto an embedded iframe and lift without focusing it. The removed grip loses implicit capture. Only mouse drags transfer capture to the stable document element, so the parent window can miss the pen's release in the iframe and keep the drag active. The same preview and cross-frame release work with a mouse.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stable capture is limited to mouse drags
- confidence: likely

## Release-click suppression can eat programmatic button activation
- where: src/react/dnd/pointerDrag.ts:86 (swallowNextClick)
- scenario: A mouse drop commits through a controlled-order callback that activates a button with button.click(), or a pen drop triggers the same callback. The window listener is already installed when the callback runs. For mouse and pen it consumes the first click without checking for a pointer-generated release, so it stops the button action and leaves the actual release click unguarded.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release-click filtering is touch-only
- confidence: sure

## Another finger clears a pending touch release-click guard
- where: src/react/dnd/pointerDrag.ts:97 (swallowNextClick)
- scenario: A touch drag ends on a browser that delays its click. The user puts a different finger down before that click arrives. The global pointerdown listener removes the old guard even though the original click still matches its pointer and coordinates. The delayed release can then activate the control under the original press after the drag already committed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: new presses clear release guards across pointer IDs
- confidence: likely

## A press can drag a replacement node registered under the same ID
- where: src/react/dnd/useDragHandle.ts:114 (useDragHandle)
- scenario: A persistent toolbar grip targets a visible node. While the user holds it below the travel threshold, the app unregisters the node and recreates a visible node with the same ID in the same parent, as when reloading a named panel in place. The grip stays connected and the parent check passes, so further motion begins a drag of the replacement. The pending gesture should expire with the original node.
- evidence: read
- severity: low
- fix:
- size: line
- cause: delayed ownership check omits node incarnation
- confidence: sure

## A grip for a hidden node still blocks scrolling and native drag
- where: src/react/dnd/useDragHandle.ts:127 (useDragHandle)
- scenario: A persistent DragHandle points to a panel that a toolbar action hides. Pressing the grip cannot start a windease drag because the source is hidden, but the hook still advertises draggable=false and cancels native dragstart. DragHandle consequently also applies touch-action:none, so a touch swipe on the now-inert grip cannot scroll the page.
- evidence: read
- severity: low
- fix:
- size: function
- cause: gesture suppression checks locks without checking source availability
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
