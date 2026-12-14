## Explicit handles can start touch drags in scroll-only mode
- where: src/react/dnd/useDragHandle.ts:57 (useDragHandle)
- scenario: Set `touchScroll={true}` on a DragHandle over a scrollable page and configure the provider with `dragThreshold={0}`. Touching the handle starts a drag immediately even though this mode promises to leave touches to the page.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: line
- cause: pointerdown only checks the hold variant
- confidence: sure

## The drag ghost survives replacement of its controller
- where: src/react/dnd/DragProvider.tsx:91 (DragProvider)
- scenario: Change splitConfig during a drag. Descendants switch to a new idle controller, but the portal keeps rendering the previous controller's last state. Releasing the old drag cannot clear that ghost once the provider unsubscribes.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragProvider.tsx
- size: function
- cause: overlay state outlives its subscription source
- confidence: sure

## Zero-threshold drags can dispatch a click on release
- where: src/react/dnd/pointerDrag.ts:116 (trackPress)
- scenario: With dragThreshold 0, press and drag a title bar containing a button, then release on that button. Starting the drag installs the controller's window release listener before trackPress installs its own. The controller drops and clears the drag first, so trackPress returns without suppressing the subsequent click.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/dnd/DragController.ts
- size: function
- cause: release listener order controls click suppression
- confidence: sure

## The ghost starts at the viewport origin until the pointer moves
- where: src/react/dnd/pointerDrag.ts:64 (trackPress)
- scenario: Hold a touch on a handle in the middle of the screen. The hold arms and displays the ghost at (0, 0) for as long as the finger remains still. A zero-threshold mouse press has the same problem.
- evidence: read
- severity: low
- fix: src/react/dnd/pointerDrag.ts, src/dnd/DragController.ts, src/dnd/DragEngine.ts
- size: function
- cause: drag start omits the press coordinates
- confidence: sure

## An empty title leaves the default drag ghost unlabeled
- where: src/react/dnd/defaultDragOverlay.tsx:62 (defaultDragOverlay)
- scenario: Start dragging a pane with `meta.title: ''`, for example after clearing an editable title field. The ghost is a blank chip instead of displaying the node id. The accessible-name helper already treats that same title as absent.
- evidence: read
- severity: low
- fix: src/react/dnd/defaultDragOverlay.tsx
- size: line
- cause: nullish fallback accepts an empty label
- confidence: sure

## Scroll-only reorder sources still arm touch drags
- where: src/react/dnd/useReorderSources.ts:81 (useReorderSources)
- scenario: Use the documented `reorder: true, touchScroll: true` settings and a provider with `dragThreshold={0}`. A touch starts a drag before the browser can recognize a scroll. In a region with nothing to scroll, that touch can also commit a reorder.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: line
- cause: scroll-only mode changes styles but leaves touch tracking enabled
- confidence: sure

## An empty drop target skips its custom intent callback
- where: src/react/dnd/useDropIntentTarget.ts:133 (useDropIntentTarget)
- scenario: A Container resolver chooses to append by returning undefined in one empty zone, or chooses an explicit cell for the first item in an empty grid. With no drawn children the hook returns insert at zero before invoking the resolver, so the explicit cell never lands.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: empty-target shortcut precedes the override
- confidence: sure

## Stack drops preview an extra sibling
- where: src/react/dnd/useDropPreview.ts:80 (useDropPreview)
- scenario: Drag a pane from another container onto the center of an equal-width strip pane with stackOnDrop enabled. The preview inserts a ghost sibling and narrows the existing panes, but the actual stack occupies the onto-pane's original slot. As the target pane moves under a steady cursor, the next sample can also resolve a different intent.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: function
- cause: every accepted stack hover falls through to insertion preview
- confidence: sure

## Stack tabs can identify a hidden child as the open pane
- where: src/react/dnd/useStack.ts:59 (useStack)
- scenario: Make the first tab hidden and leave activeId unset, or explicitly configure the hidden tab. The strategy filters hidden children and displays the first visible child, but the model marks the hidden child active. That hidden child can also prevent band lookup even when visible tabs received band channels.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: active and band lookup use all registered children
- confidence: sure

## The stack model reports the regular selection while zoom displays another pane
- where: src/react/dnd/useStack.ts:59 (useStack)
- scenario: In a stack of A and B with activeId A and zoom B, the body displays B full-size while useStack reports A as the tab being shown.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: active lookup ignores the zoom override
- confidence: sure

## The drag state hook throws during server rendering
- where: src/react/dnd/useDragState.ts:12 (useDragState)
- scenario: Server-render a Provider and DragProvider subtree containing a status component using useDragState. React requires getServerSnapshot for useSyncExternalStore on this path and throws instead of rendering the idle state.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragState.ts
- size: line
- cause: missing server snapshot
- confidence: sure

## A mounted drop hook keeps targeting a replaced DOM element
- where: src/react/dnd/useDropTarget.ts:48 (useDropTarget)
- scenario: A host uses the documented hook with one ref and switches the element it renders from a div to a section in a different position, keeping its node id and options. The effect never re-registers because the ref object has the same identity. Hit-testing still reads the detached div, so drops on the section stop working.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: function
- cause: registration depends on ref identity but captures its current element
- confidence: sure

## Switching fit on leaves the container's drop zone bound to detached chrome
- where: src/react/dnd/useDropIntentTarget.ts:103 (useDropIntentTarget)
- scenario: Toggle a Zone's fitted view while leaving its drop props and strategy unchanged. The added frame remounts the referenced shell, but the drop effect watches the ref object and continues to measure the detached old shell.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: registration never observes a new ref value
- confidence: sure

## Escape leaves the pointer gesture's global guards installed
- where: src/react/dnd/pointerDrag.ts:76 (trackPress)
- scenario: Start a drag and press Escape while holding the pointer still. The controller cancels immediately, but the press leaves its selectstart handler on window until the next matching move or release. For an armed touch hold, the global touchmove claim and context-menu blocker survive as well.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: press teardown does not observe controller cancellation
- confidence: sure

## A retired drag provider leaves its old gesture running
- where: src/react/dnd/DragProvider.tsx:91 (DragProvider)
- scenario: Begin a drag through a provider and unmount it while the button remains held, for example by closing its workspace with the keyboard. The cleanup removes only the overlay subscription. The retired controller keeps its active session and global release and Escape listeners, and can still process the release and emit drag events after its owner has gone.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragProvider.tsx, src/react/dnd/pointerDrag.ts
- size: function
- cause: provider cleanup does not cancel owned gestures
- confidence: sure

## A nested explicit handle can also start its ancestor's drag
- where: src/react/dnd/useDragHandle.ts:57 (useDragHandle)
- scenario: Place a panel with its own DragHandle inside a container wrapped in another DragHandle. Pointerdown on the inner handle bubbles and arms both sources. If the inner pane becomes move-locked before threshold travel, the inner begin fails and the outer pane starts moving from the same press.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/DragHandle.tsx
- size: function
- cause: explicit drag handles do not check nested source ownership
- confidence: sure

## Live insertion geometry makes the resolved seam depend on approach direction
- where: src/react/dnd/useDropIntentTarget.ts:123 (useDropIntentTarget)
- scenario: Drag an external item to x=100 in a 300px strip with two equal panes, then back to x=60. The first sample inserts after A, and the preview shrinks A from 150px to 100px. At x=60 the hook compares against A's new midpoint of 50 and still resolves after A. Coming directly to x=60 before any preview resolves before A using its original midpoint of 75.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: filtering out the preview source leaves the other panes displaced
- confidence: sure

## A custom grip using the hook can hand the gesture to native drag and drop
- where: src/react/dnd/useDragHandle.ts:74 (useDragHandle)
- scenario: Use the documented hook spread on a custom title bar containing an image and drag the image. The hook gives the grip only pointer handlers, so the image can start a browser-native drag. The built-in DragHandle cancels dragstart specifically because WebKit can then stop sending pointer events without cancel or release.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: native drag suppression is missing from the custom-handle path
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

<!-- done: 18 findings, files read: 12 -->
