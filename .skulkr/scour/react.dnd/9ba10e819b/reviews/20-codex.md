## Imperative iframe drags render the overlay in the outer viewport
- where: src/react/dnd/DragProvider.tsx:150 (DragOverlayPortal)
- scenario: Render a drop surface in a same-origin iframe and begin its drag through the documented controller accessor with `tryBegin(id, { targetWindow: frame.contentWindow, cursor: { x: 30, y: 40 } })`. The controller hit-tests in the iframe, but only trackPress populates documentForDrag, so the ghost and cursor rule go into the outer document. The overlay should use the controller's active viewport.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/react/dnd/pointerDrag.ts
- size: function
- cause: drag document tracked only by pointer adapter
- confidence: sure

## Canceling a mouse drag loses click suppression when a secondary button is held
- where: src/react/dnd/pointerDrag.ts:82 (consumeReleaseClick)
- scenario: Begin a mouse drag on a button grip, hold the secondary button too, then press Escape and release the primary button over the grip first. Cancellation releases the root capture. The browser dispatches mouseup and the primary click without a pointerup while the secondary button is still held. The canceled-release watcher only listens for pointerup, so the button can activate after Escape.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canceled release watcher omits the primary mouseup fallback
- confidence: sure

## A pen release can finish an in-progress mouse drag
- where: src/react/dnd/pointerDrag.ts:287 (trackPress)
- scenario: On a pen-enabled PC, keep the mouse button down during a drag and tap the pen in the same window. The pen's pointerup is ignored by the pointer-ID check, but its compatibility mouseup can still drop the mouse's pane at the pen position. The mouseup fallback for mouse button chords should only accept the mouse's release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mouseup fallback bypasses pointer ownership
- confidence: likely

## Drop registration keeps the old element when a child replaces the shared ref
- where: src/react/dnd/useDropTarget.ts:35 (useDropRegistration)
- scenario: A parent calls useDropTarget with an object ref it passes to a child, and the child switches its root from a div to a section using local state. The child's commit updates ref.current without rendering the hook owner, so the section never receives the registration and the detached div remains registered. The target should follow the committed ref element.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref changes are observed only on hook-owner commits
- confidence: sure

## Removing an insertion callback can silently promote a target's unrelated policy
- where: src/react/dnd/useDropTarget.ts:106 (useDropTarget)
- scenario: Register a base useDropTarget with a legacy index callback and an accepting policy, then layer a second registration with a rejecting policy for the same ID. Remove only the base index callback on rerender. The base is disposed and added back as the newest layer, so the rejecting policy is overridden even though neither policy changed. Callback presence changes should preserve the existing precedence of unrelated fields.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/DragController.ts
- size: design
- cause: option-shape changes rebuild and reorder registration layers
- confidence: sure

## A wrapped flex line can be mistaken for multiple drop tracks
- where: src/react/dnd/useDropIntentTarget.ts:192 (flowDropIntent)
- scenario: A 400px-wide, 200px-high horizontal flex surface has flex-wrap enabled, with two 100px-wide, 40px-high panes on one line. Align the first pane at cross-start and the second at cross-end of the stretched line. Hover the empty space at x=250, y=20 with an incoming pane. The panes' y intervals do not overlap, so the resolver selects a track containing only the first pane and inserts between them. The point is past both panes along their shared line and should insert after both.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: track detection equates line membership with cross-axis overlap
- confidence: sure

## A single child in vertical CSS flow gets the wrong insertion axis
- where: src/react/dnd/useDropIntentTarget.ts:125 (flowAxis)
- scenario: Use a CSS flow Zone with writing-mode: vertical-rl and one block child. Drag a second child in over the left and right halves of that first block at the same y. The default axis is y, so both points produce the same seam even though the next block is laid out to the left. The one-child fallback should follow the CSS block axis.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: non-flex fallback assumes horizontal writing mode
- confidence: sure

## An empty stack loses its tab band while previewing an incoming pane
- where: src/react/dnd/useStack.ts:59 (useStack)
- scenario: An empty stack with headerSize and a tab-strip overlay previews the first incoming pane. The preview stack strategy publishes the reserved band on that pane's channels, but useStack only looks for a band on an existing store tab. A strip using model.band cannot draw its reserved preview band until the pane has been dropped.
- evidence: read
- severity: low
- fix:
- size: line
- cause: band lookup ignores the incoming preview's channels
- confidence: sure

## Locked grips still disable touch scrolling
- where: src/react/dnd/useReorderSources.ts:246 (useReorderSources)
- scenario: In a phone list whose rows use reorder: true, put lock.move on a row and swipe vertically from that row. The pointer handler refuses the press but the wrapper still sets touch-action: none, so the list neither drags nor scrolls. The same happens on a standalone DragHandle for a locked pane because it sets touch-action based only on enabled and touchScroll. A grip that rejects the gesture should leave scrolling available.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragHandle.tsx, src/react/dnd/useDragHandle.ts
- size: function
- cause: touch policy ignores drag locks
- confidence: sure

## An inline handle can accept mouse drags but lose touch drags to scrolling
- where: src/react/dnd/useReorderSources.ts:79 (bindHandlePolicy)
- scenario: Use reorder: 'handle' with a plain inline strong element marked data-windease-handle. The hook accepts it as the grip, but only inline span handles get display: inline-block in the shipped stylesheet. Touch-action does not apply to a non-replaced inline box, so a finger swipe scrolls and cancels the pointer instead of starting the documented drag.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: line
- cause: touch-claim styling gives a box only to span handles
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

<!-- done: 10 findings, files read: 12 -->
