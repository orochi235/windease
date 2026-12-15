## An enclosing container's drag preview clears an unrelated stack's active tab
- where: src/react/dnd/useStack.ts:64 (useStack)
- scenario: Render a stack's tab strip in the stack panel's chrome outside its own layout provider, as allowed by the hook's config fallback. While dragging another panel into the enclosing strip, that strip publishes the dragged panel's placement and previewSourceId. The tab strip now reports activeId undefined even though its own stack is still displaying its configured active tab.
- evidence: read
- severity: medium
- size: design
- cause: preview placement read without verifying which container owns the layout
- confidence: sure

## Marking the reorder wrapper itself as its grip does not start a touch drag
- where: src/react/dnd/useReorderSources.ts:75 (bindHandlePolicy)
- scenario: In handle mode, mark the source element itself with data-windease-handle. ownHandle accepts it, so dragging by mouse works. bindHandlePolicy only visits descendants, so the wrapper never gets the claim rule. A finger swipe on it can scroll and cancel the press before the reorder starts.
- evidence: read
- severity: medium
- size: line
- cause: grip policy scans descendants while press ownership includes the source itself
- confidence: sure

## Escape only suppresses the canceled drag's release click for two seconds
- where: src/react/dnd/pointerDrag.ts:93 (consumeReleaseClick)
- scenario: Mouse-drag from a handle with a clickable ancestor, press Escape with the mouse button down, wait three seconds, and then release inside that ancestor. The release watcher has expired, so the browser can deliver a click to the ancestor from the canceled drag.
- evidence: read
- severity: low
- size: function
- cause: suppression expires before the physical press ends
- confidence: sure

## A drop target keeps measuring a detached element after a child-only rerender
- where: src/react/dnd/useDropTarget.ts:33 (useDropRegistration)
- scenario: Call useDropTarget in a parent and pass its stable object ref to a child component that renders the target. Let the child's own state toggle between a div and a section. React assigns the replacement to ref.current without rerendering the hook owner, so its layout effect never rebinds. Drag hit-tests keep reading the detached div instead of the section.
- evidence: read
- severity: medium
- size: design
- cause: registration observes hook-owner renders instead of ref attachment
- confidence: sure

## A custom resolver sees child order change when its own preview appears
- where: src/react/dnd/useDropIntentTarget.ts:351 (useDropIntentTarget)
- scenario: Give a grid Container raise: 'focus' and a custom dropIntent that uses resolveDropIntent and visibleIndex. Focus a child so store order changes while the Container preserves that child's DOM position. The initial hover hands the resolver DOM-ordered rectangles. Once it opens a preview, the next sample at the same cursor hands it store-ordered base rectangles. The same midpoint scan can pick a different seam with no pointer movement or intervening store mutation.
- evidence: read
- severity: medium
- size: function
- cause: measured and base rectangles use different orderings when a custom resolver is installed
- confidence: sure

## An imperative iframe drag renders its ghost in the parent document
- where: src/react/dnd/DragProvider.tsx:150 (DragOverlayPortal)
- scenario: In a React portal into a same-origin iframe, get the controller with useDragController and start a drag with tryBegin's targetWindow set to the iframe. The controller hit-tests iframe-local coordinates, but the overlay uses the parent module's document because only trackPress records the drag origin. Both the ghost and cursor style appear in the parent viewport.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/react/dnd/DragProvider.tsx, src/react/dnd/pointerDrag.ts
- size: design
- cause: overlay reads a separate origin map populated by only the React pointer adapter
- confidence: sure

## A move-locked reorder pane still consumes touch scrolling
- where: src/react/dnd/useReorderSources.ts:246 (useReorderSources)
- scenario: Put a move-locked pane in a scrollable reorder: true container. Swiping over the pane cannot start a drag because canReorder rejects it, but the wrapper still has touch-action: none, so a swipe there cannot scroll the container either. The same mismatch holds when the parent's dragOut lock prohibits the gesture.
- evidence: read
- severity: medium
- size: function
- cause: touch policy ignores the locks checked by the pointer handler
- confidence: sure

## A flow grid with one item resolves left and right drops along the vertical axis
- where: src/react/dnd/useDropIntentTarget.ts:125 (flowAxis)
- scenario: Use a flow Zone styled with display: grid and two equal columns, with one existing pane and no declared axis. Drag a pane from another zone over the right half of the existing pane at a point above its vertical midpoint. The resolver falls back to y because there is only one rect, so it inserts before the existing pane. The same row should resolve by x, as it does once both columns are occupied.
- evidence: read
- severity: medium
- size: function
- cause: single-item CSS grid falls back to the block axis without reading grid flow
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

<!-- done: 8 findings, files read: 12 -->
