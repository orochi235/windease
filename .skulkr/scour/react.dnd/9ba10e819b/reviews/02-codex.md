## DragHandle starts touch drags with touchScroll enabled
- where: src/react/dnd/DragHandle.tsx:32 (DragHandle)
- scenario: Set touchScroll={true} on a handle in a scrollable page → the component removes touch-action: none, but the hook still tracks the press and can begin a drag before the browser takes over or on a swipe the browser cannot scroll. For example, dragThreshold={0} starts it immediately on touch down. True promises to leave every touch to scrolling.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: line
- cause: the pointer-down handler checks only the hold option
- confidence: sure

## Replacing the provider's controller strands its drag overlay
- where: src/react/dnd/DragProvider.tsx:91 (DragProvider)
- scenario: Start a drag, then rerender the provider with a changed splitConfig or a fresh inline stackConfig object → the children switch to a new controller and the overlay unsubscribes from the old one. Even when the old controller ends the drag, the ghost keeps its last position until the new controller publishes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription replacement retains the outgoing controller's state
- confidence: sure

## A zero-threshold drag can activate the pressed button on release
- where: src/react/dnd/pointerDrag.ts:150 (trackPress)
- scenario: With dragThreshold={0}, drag a panel using a handle containing a button and release over that button → tryBegin installed the controller's window pointerup listener before trackPress installed its own. The first listener drops and clears the session, so trackPress returns at its ownership check without swallowing the click. A completed drag can also run the button's onClick.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag completion runs before the press handler can suppress the click
- confidence: sure

## The release point is ignored when committing a drag
- where: src/react/dnd/pointerDrag.ts:118 (trackPress)
- scenario: The last pointermove lands on the inside edge of a drop target and the next delivered event is pointerup just outside it → drop flushes the last move and commits to that target. The release supplies the actual coordinates, but they only reach the trace.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: the release coordinates never reach hit-testing
- confidence: sure

## Reorder children still initiate touch drags with touchScroll enabled
- where: src/react/dnd/useReorderSources.ts:93 (useReorderSources)
- scenario: Turn on touchScroll in the Reorder story and swipe along a tab → the wrapper still tracks touch pointerdown and can cross the drag threshold before the browser cancels it, or drag on a surface with no available scroll. True is documented to leave every touch to the page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the reorder press handler changes touch styling but still tracks touch presses
- confidence: sure

## An empty target bypasses its custom drop intent
- where: src/react/dnd/useDropIntentTarget.ts:133 (useDropIntentTarget)
- scenario: Drop onto an empty grid whose dropIntent callback returns a cell based on the cursor and viewport → the callback never receives the empty rect list. The drop inserts at index zero, so the node flows to the first cell instead of occupying the requested cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the empty-rect fallback runs before the custom resolver
- confidence: sure

## Edge scrolling uses stale child bounds during a split preview
- where: src/react/dnd/useDropIntentTarget.ts:126 (useDropIntentTarget)
- scenario: Hold a split hover at the edge of a scrolling strip with several panes stacked along the scroll axis → auto-scroll moves other panes under the cursor, but the resolver keeps using the frozen viewport rects and can split the original pane after it has scrolled away. The live harvest sees the scroll and is discarded while the preview marker is present.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached screen coordinates are reused across scroll offsets
- confidence: sure

## A drop hook stays attached to the old element after a ref changes current
- where: src/react/dnd/useDropTarget.ts:48 (useDropTarget), src/react/dnd/useDropIntentTarget.ts:103 (useDropIntentTarget)
- scenario: A component keeps one useRef and one node id while toggling the drop surface from a bare div to a section → the effect dependencies stay equal, so hit-testing still measures the detached div. A surface mounted conditionally after the initial effect similarly stays unregistered until another dependency changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registration follows ref identity rather than the element it holds
- confidence: sure

## An element-only split preview displaces the pane it is shading
- where: src/react/dnd/useDropPreview.ts:79 (useDropPreview)
- scenario: Set splitPreview="element" on a horizontal strip with two equal-width panes and drag a third pane across a split band → the hook supplies an insertion preview without a split descriptor. The layout adapter appends the ghost, shrinking the original panes, and splitPreviewStyle shades half of that newly narrowed slot. Element mode promises to leave the onto-pane full-size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: element-only split falls through to insertion preview
- confidence: sure

## Stack previews move siblings as if the source were being inserted
- where: src/react/dnd/useDropPreview.ts:79 (useDropPreview)
- scenario: Set stackOnDrop on a strip and hover a pane's center with a node from another parent → the layout adapter inserts a ghost as an extra sibling. The actual stack drop wraps or docks into the hovered pane's slot without adding a sibling, so the row jumps back on commit and the moving pane can shift the center band under the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a stack intent produces the same preview input as a plain insert
- confidence: sure

## useStack can mark a hidden or zoomed-away tab as active
- where: src/react/dnd/useStack.ts:59 (useStack)
- scenario: Activate tab B and hide it, or set the stack's zoom to tab A → useStack can keep reporting B as selected. The layout runs only over visible children and puts the zoomed child ahead of activeId, so it displays A. When children are all hidden, the hook still reports an active tab even though there is no body.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active-tab selection is duplicated without the layout's visibility and zoom rules
- confidence: sure

## A hidden first tab makes useStack lose the visible tab band
- where: src/react/dnd/useStack.ts:55 (useStack)
- scenario: Hide the first child of a stacked stack with two visible children remaining → the layout still emits the shared band on both remaining children, but useStack looks for it only on the first entry in childOrder. Consumers drawing from band get undefined and lose their positioned tab strip.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: band lookup uses a child excluded from layout
- confidence: sure

## useDragState throws during server rendering
- where: src/react/dnd/useDragState.ts:12 (useDragState)
- scenario: Server-render a Provider and DragProvider with a component that reads useDragState to draw a drop indicator → React's useSyncExternalStore requires a server snapshot and throws before rendering, even though the initial drag state is null.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the server snapshot argument is missing
- confidence: sure

## Nested drag handles can start a drag of the outer node
- where: src/react/dnd/useDragHandle.ts:60 (useDragHandle)
- scenario: A recursive panel's handle wraps a subtree with an inner panel and its own DragHandle. Press the inner grip first, then cross the threshold → both pointerdown handlers start trackers. Normally the inner tracker wins, but if the inner node is locked against movement, the inner handler is a no-op and the same press drags the outer panel. Presses on the inner grip should stay with that grip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bubbling pointerdown is handled without checking the nearest explicit grip
- confidence: sure

## A held drag first draws its ghost at the viewport origin
- where: src/react/dnd/pointerDrag.ts:68 (trackPress)
- scenario: Hold a finger still on a touchScroll="hold" handle near the middle of the screen → the timer begins the drag, but the ghost renders at (0, 0) and stays there until the first post-hold movement. The tracker already has the press coordinates and should initialize the cursor there. A zero-threshold mouse drag also starts at the origin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: beginning from a timer or pointerdown never submits the current point
- confidence: sure

## A canceled press can finish another pointer's drag of the same node
- where: src/react/dnd/pointerDrag.ts:60 (trackPress)
- scenario: Start a touch drag, cancel with Escape while leaving that finger down, then start a fresh drag of the same node with a second finger. Lift the first finger → its still-installed release listener sees the matching node id and drops the second finger's session. Only the second finger should be able to finish it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: press ownership is identified by node id and survives session cancellation
- confidence: sure

## Unmounting a drag provider leaves a pending touch hold armed
- where: src/react/dnd/pointerDrag.ts:132 (trackPress)
- scenario: Press a touchScroll="hold" grip for a store-backed node, then close the subtree containing DragProvider before the delay, leaving the externally owned store and node in place. The hold timer and window listeners survive teardown. The timer starts a drag on the detached controller and claims window touchmoves, suppressing scroll in the remaining UI until the original press ends.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragProvider.tsx, src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: design
- cause: the press tracker has no teardown tied to React ownership
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 17 findings, files read: 12 -->
