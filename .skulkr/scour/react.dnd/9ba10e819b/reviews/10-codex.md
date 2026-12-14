## A move-locked grip still cancels native drags from its descendants
- where: src/react/dnd/useDragHandle.ts:125 (useDragHandle)
- scenario: Put a native draggable link inside a whole-pane grip and set the pane's move lock. The grip's pointer handler becomes a no-op, but its bubbling dragstart handler still cancels the link's native drag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: native drag suppression remains enabled when the pointer gesture is locked
- confidence: sure

## A horizontal flow with one child inserts according to pointer height
- where: src/react/dnd/useDropIntentTarget.ts:267 (useDropIntentTarget)
- scenario: Drop an external pane on the right half of the sole item in a horizontal flex-row Zone, above that item's vertical midpoint. The one-rect axis inference returns y, so the pane is inserted before the item instead of after it. The same cross-axis confusion occurs in a wrapped flex row with one item per line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rectangle-only axis inference ignores the flow's flex direction
- confidence: sure

## Live previews keep hit-testing children removed during a drag
- where: src/react/dnd/useDropIntentTarget.ts:203 (useDropIntentTarget)
- scenario: Start an external insert preview after two fixed 100px strip panes A and B, then hide A while the preview stays active. At x=75 in the right half of the now-leading B, the original rectangles still put A at 0–100 and B at 100–200. The resolver returns the seam before B, so the dragged pane lands before B even though the pointer is past B's displayed midpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview baseline freezes child membership as well as geometry
- confidence: sure

## A drop registration can stay bound to a detached element after a child-only commit
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: Call useDropTarget in a parent and pass its object ref to a child that switches its own root element from a div to a section using local state. React updates ref.current without re-rendering the parent. The controller keeps the detached div as the drop target, leaving the visible section unable to receive drops until the parent next renders.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: registration observes hook renders instead of element attachment
- confidence: sure

## An outer explicit grip can claim a press that a nested reorder source exempts
- where: src/react/dnd/useReorderSources.ts:78 (isNestedReorderGrip)
- scenario: Put an input in a reorder-enabled child of a container whose whole surface is an explicit DragHandle. The nested reorder handler exempts the input, and the outer handle interprets that exemption as permission to take the press. Dragging to select text can start a drag of the containing node.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: the outer grip conflates ownership with the inner grip's eligibility
- confidence: sure

## A stack reports its old active tab when the preview places an incoming tab first
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: In a stack with pane A and no configured activeId, preview an insert at index 0 from another container. The layout places only the incoming pane. The tab model searches only current children for that placement, falls back to A, and reports A as active even though the preview has withheld it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview placement lookup is limited to pre-drop children
- confidence: sure

## A drag in an iframe can drop on a target in the enclosing document
- where: src/react/dnd/pointerDrag.ts:181 (trackPress)
- scenario: Use one DragProvider with a React portal into a same-origin iframe and register targets both inside and outside the iframe. Drag over a spot at iframe-local (50, 50) with no iframe target there, while an outer target covers (50, 50) in the top viewport. The gesture correctly listens to the iframe window but the hit-test receives its raw coordinates and compares them against both documents' rects. Releasing can move the node into the unrelated outer target.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/targets.ts
- size: design
- cause: source document is used for events and the overlay but discarded for target selection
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

<!-- done: 7 findings, files read: 12 -->
