## Importing the React entry requires an undeclared React DOM dependency
- where: src/react/dnd/DragProvider.tsx:12 (DragProvider)
- scenario: Install windease and its declared React peer in a React app using a different renderer, and import a store hook from the React entry point. The entry loads DragProvider, whose static react-dom import fails resolution even if the app never mounts a DragProvider. The React entry should either declare that dependency or let consumers of the other hooks load without it.
- evidence: read
- severity: medium
- fix: package.json, src/react/index.ts
- size: design
- cause: portal renderer imported unconditionally
- confidence: sure

## The body portal hides the drag ghost behind modal dialogs
- where: src/react/dnd/DragProvider.tsx:165 (DragOverlayPortal)
- scenario: Open a native dialog with showModal() and drag a pane between drop targets inside the dialog. The default ghost is portaled to document.body, below the dialog and its backdrop in the browser's top layer. The chip disappears behind the dialog even while the drag and its previews work. The ghost should be visible in the layer hosting the grip.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/dnd/DragController.ts
- size: design
- cause: portal destination has document identity but no top-layer context
- confidence: sure

## A second finger can disarm suppression of the first finger's release click
- where: src/react/dnd/pointerDrag.ts:97 (swallowNextClick)
- scenario: Start a touch drag on a clickable grip on a browser that delays its compatibility click. Release, then put a second finger down elsewhere before that click arrives. The second pointerdown removes the first drag's click listener, so the delayed click can activate the grip. The first release should stay suppressed even when another pointer presses.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression expires on any pointerdown
- confidence: likely

## A press can take over an imperative replacement drag for the same node
- where: src/react/dnd/pointerDrag.ts:216 (trackPress)
- scenario: A host subscribes to DragController and hands a pointer drag off to an imperative session by canceling it and immediately starting the same node again inside its start notification. The original tryBegin still returns true, and the replacement has the same draggingId. The original press captures the pointer and its release drops the replacement session. A canceled press should stop even if the same node already has a new session.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: node identity used as gesture identity
- confidence: sure

## A pending grip press can drag a replacement node with a reused ID
- where: src/react/dnd/useDragHandle.ts:114 (useDragHandle)
- scenario: Press a grip without crossing the threshold. While the pointer is down, refresh the pane from the host by unregistering it and registering a visible replacement with the same ID and parent in one task, leaving the keyed grip mounted. The next movement starts a drag of the replacement. A press should stay bound to the node instance it began on.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership check retains only ID and parent
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 5 findings, files read: 7 -->
