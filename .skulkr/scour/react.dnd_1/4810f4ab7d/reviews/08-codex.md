## A native draggable ancestor can take over a press on an explicit grip
- where: src/react/dnd/pointerDrag.ts:149 (trackPress)
- scenario: Put a DragHandle inside a native draggable card and set DragProvider's dragThreshold to 16px. Press the handle and move far enough for the browser to start dragging the card, but less than 16px. The native dragstart targets the ancestor, so its event path never includes the grip and the window listener lets the browser take over. The drag handle's accepted press should retain ownership while it waits for the threshold.
- evidence: read
- severity: medium
- size: function
- cause: native drag source assumed to be inside the pressed grip
- confidence: sure

## The default cursor override misses styles inside shadow roots
- where: src/react/dnd/DragProvider.tsx:153 (DragOverlayPortal)
- scenario: Mount a board in a shadow root and give its title bars a local cursor: grab rule. Drag over an accepting or rejecting pane in the same root. The ghost changes, but the local cursor stays grab because the universal rule injected into the document head cannot select the shadow descendants. The cursor should reflect the same drag and rejection state it reflects on light-DOM panes.
- evidence: read
- severity: low
- size: function
- cause: cursor stylesheet installed only in the document
- confidence: sure

## A pending touch hold still suppresses the context menu after losing its source eligibility
- where: src/react/dnd/pointerDrag.ts:167 (trackPress)
- scenario: Set a one-second touchHold delay on a grip around a link. While a finger is holding the link, a host update locks the node's move axis. If the browser delivers its long-press contextmenu before the timer expires, suppressHoldMenu cancels it, even though canBegin already rejects the press. The user loses the link menu and cannot drag. A pending press that can no longer start a drag should leave the menu available.
- evidence: read
- severity: low
- size: line
- cause: menu suppression skips the pending press ownership check
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 3 findings, files read: 7 -->
