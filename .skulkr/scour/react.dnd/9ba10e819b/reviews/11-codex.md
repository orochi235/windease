## A one-child horizontal flow target inserts using the vertical midpoint
- where: src/react/dnd/useDropIntentTarget.ts:382 (useDropIntentTarget)
- scenario: Drag a second card into a CSS flex row with one existing card and no declared axis. Moving to the left or right of the existing card at the same height should select opposite seams. The inferred axis is always y for a one-card target, so both points select the same seam.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts
- size: function
- cause: axis inference requires two children and falls back to y regardless of CSS
- confidence: sure

## A drop target stays registered on an old element when only its child rerenders
- where: src/react/dnd/useDropTarget.ts:33 (useDropRegistration)
- scenario: A component calls useDropTarget with a ref passed to a child. The child uses its own state to mount the target or replace its div with a section. The ref changes without rendering the component that calls the hook. The target stays absent or bound to the detached div until the hook owner rerenders.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: ref changes are sampled only in the hook owner's passive effect
- confidence: sure

## An outer drag handle cancels native drags inside an exempt nested reorder region
- where: src/react/dnd/useDragHandle.ts:125 (useDragHandle)
- scenario: Place a native draggable link or image in a nested reorder wrapper outside its marked grip, inside an outer DragHandle. The nearest reorder wrapper correctly leaves the press alone and the outer handle declines pointer ownership, but its unconditional bubbling dragstart handler still cancels the native drag.
- evidence: read
- severity: medium
- fix: src/react/dnd/nativeDrag.ts
- size: function
- cause: native drag suppression bypasses the pointer ownership checks
- confidence: sure

## The drag overlay opens in the wrong document for an imperative iframe drag
- where: src/react/dnd/DragProvider.tsx:149 (DragOverlayPortal)
- scenario: A consumer portals a grip into an iframe and starts a drag with useDragController().tryBegin(id, { cursor, targetWindow: iframe.contentWindow }). The controller uses iframe coordinates and filters targets to that document, but the overlay portals into the outer body and draws at those same coordinates there.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/dnd/DragController.ts
- size: function
- cause: document lookup depends on pointer tracking's private map
- confidence: sure


## The stack model misses an incoming tab selected by its preview layout
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: Hover an external tab over a nonempty stack with no activeId, with an insert intent at index 0. The stack strategy places the incoming tab as its first item, but useStack searches only the target's stored children for that placement and reports the old first tab. The model should report the tab selected by the preview when its layout is in scope.
- evidence: read
- severity: medium
- size: function
- cause: preview placements are filtered through pre-drop membership
- confidence: sure

## Preview hit-testing retains stale child positions when a pane is resized
- where: src/react/dnd/useDropIntentTarget.ts:290 (useDropIntentTarget)
- scenario: Keep a drag over a strip with a live insertion preview while the host updates a pane's fixed placement.size. The frame dimensions and visible order can stay fixed as the base pane midpoints move. The cursor keeps resolving insert seams against the old midpoints, including at release, although the current base layout has the new positions.
- evidence: read
- severity: medium
- size: function
- cause: preview baseline invalidates only on outer size or membership changes
- confidence: sure

## A second touch cancels a pending hold on a reorder surface
- where: src/react/dnd/useReorderSources.ts:140 (useReorderSources)
- scenario: Hold a finger on one child of a touchScroll hold container and tap another of its children before the hold expires. When one Container renders both wrappers, the second press disposes the first press's timer. Lifting the second finger leaves the original stationary finger down with no hold or drag.
- evidence: read
- severity: low
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: pending press ownership is shared across pointers without checking their ids
- confidence: sure

## A turned container maps the pointer to the wrong grid cell and preview cursor
- where: src/react/dnd/useDropIntentTarget.ts:375 (useDropIntentTarget)
- scenario: Give a container child of a strip a quarter-turn with hints.turn and render a grid with drop.cell inside it. A pointer over the grid's local top-left cell can resolve to another cell because the conversion treats screen x and y as layout x and y. A custom layout preview reading its cursor sees the same axis error.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts, src/view-dom.ts
- size: function
- cause: target and preview use axis-aligned conversion for rotated content
- confidence: sure

## A delayed touch click can activate controls after a hold drag
- where: src/react/dnd/pointerDrag.ts:36 (swallowNextClick)
- scenario: Start a hold drag on a clickable grip with touch-action auto, then release without sliding. On a mobile page where the browser delays synthesized taps for double-tap zoom, the zero-delay removal runs before the click arrives. The same release can both finish the drag and activate the grip's click action.
- evidence: read
- severity: low
- size: function
- cause: click suppression assumes click and pointerup share a task
- confidence: likely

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

<!-- done: 9 findings, files read: 12 -->
