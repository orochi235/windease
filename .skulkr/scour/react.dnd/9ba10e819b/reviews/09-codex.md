## Releasing the primary button during a mouse chord can drop on the secondary release
- where: src/react/dnd/pointerDrag.ts:185 (trackPress)
- scenario: Start dragging with the left mouse button, press the right button, then release left and right without moving. Pointer Events emits pointerup when the last button is released. The primary-button check runs only on pointermove, so the right-button pointerup commits the drag after the primary button has already been released.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release handling ignores the initiating button
- confidence: sure

## Window listeners strand a mouse drag released over an iframe
- where: src/react/dnd/pointerDrag.ts:208 (trackPress)
- scenario: Press an ordinary drag handle in the top-level document, start dragging, cross into an iframe, and release there. Mouse presses lack implicit pointer capture, and the iframe's pointerup does not propagate to the parent window. Crossing into an iframe by pointer movement alone need not blur the parent. The drag and ghost remain active until a later event in the parent clears them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release tracked only within the source browsing context
- confidence: likely

## A one-item horizontal flow target resolves drops along the vertical axis
- where: src/react/dnd/useDropIntentTarget.ts:268 (useDropIntentTarget)
- scenario: Drop into a CSS flex row that currently contains one card. With no declared axis, axisFromRects falls back to y. Points immediately to the left and right of the card at the same height produce the same seam, although one should insert before it and the other after it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ambiguous geometry defaults to the vertical axis without consulting CSS
- confidence: sure

## A wrapped row can lose its next insertion seam beside a taller card
- where: src/react/dnd/useDropIntentTarget.ts:95 (flowDropIntent)
- scenario: Arrange A and B in one LTR flex row with align-items: start, A 100px tall and B 40px tall, and C in the next row. Drop to the right of B's midpoint and 70px down the first row. The resolver includes A alone and inserts between A and B instead of after B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row membership determined by each child's cross-axis coverage
- confidence: sure

## Wrapped reverse flow can choose the wrong seam between tracks
- where: src/react/dnd/useDropIntentTarget.ts:103 (flowDropIntent)
- scenario: A row wrap-reverse container has two equal cards on its bottom row and the dragged third card alone on its top row. A drop in the gap between rows should leave the third card after the bottom pair. The resolver removes the source, sees identical first and last y coordinates, treats the tracks as forward, and returns index 0 instead of 2.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wrap direction inferred from individual child offsets after removing the source
- confidence: sure

## Custom splits registered through useDropTarget cannot receive a stack's handoff
- where: src/react/dnd/useDropTarget.ts:104 (useDropTarget)
- scenario: Use the documented getDropIntent registration to customize an enclosing target and return a split over a child stack's pane. The stack cedes there, but the engine only asks ancestors marked splits, and this hook never marks its resolver. The drop goes into the stack instead of performing the custom split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing split capability on a custom intent registration
- confidence: sure

## A hold can start after its reorder grip has been removed
- where: src/react/dnd/useReorderSources.ts:109 (useReorderSources)
- scenario: Hold a touch on a store-driven Container child's reorder grip, then hide that child before the hold timer expires, for example on a store update. The child wrapper unmounts but the Container and its useReorderSources hook remain mounted. The timer still starts a drag of the now-hidden node, because tryBegin checks membership and locks, which hiding preserves.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: pending press lifetime tied to the container instead of its grip
- confidence: sure

## Stack selection points at an old tab while an incoming tab owns the preview body
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: Drag a pane from another container to insert at index 0 in a stack with no activeId. The preview lays out the incoming pane as the only body. useStack searches placements only for current children and falls back to the old first tab, reporting it as active even though the strategy withheld it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active preview lookup limited to committed children
- confidence: sure

## An imperative drag in an iframe portals its overlay into the parent document
- where: src/react/dnd/DragProvider.tsx:149 (DragOverlayPortal)
- scenario: Render the provider from the top-level React root into a same-origin iframe using a portal. Start a drag through useDragController().tryBegin with the iframe's targetWindow and cursor coordinates. The controller listens in the iframe, but only trackPress populates documentForDrag. The overlay falls back to the top-level body and draws at iframe-relative coordinates there.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: overlay origin only recorded for pointer-driven entry points
- confidence: sure

## The target hook keeps measuring a detached element when only its ref-owning child re-renders
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: A host calls useDropTarget with a stable ref passed to a child that toggles its root element from its own local state. React swaps ref.current without rendering the hook owner. The effect never re-runs, so hit-testing keeps measuring the detached element and the new visible drop area cannot receive drops.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: ref identity changes observed only during the registering component's commits
- confidence: sure

## A viewport resize during an insertion preview leaves obsolete drop midpoints
- where: src/react/dnd/useDropIntentTarget.ts:203 (useDropIntentTarget)
- scenario: Preview an insert into an equal-width strip, then widen it by dragging a surrounding splitter or resizing the window while keeping the drag active. The strip redistributes layout widths, but its position and CSS scale can stay the same. The target keeps the old undisplaced rectangles throughout the preview and still switches seams at the old midpoints, even at release.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: preview baseline invalidates on preview exit but ignores layout changes
- confidence: sure

## Unplaced panes retained for measurement enter the drop resolver's child list
- where: src/react/dnd/useDropIntentTarget.ts:207 (useDropIntentTarget)
- scenario: Give the inactive tab in a stack content sizing so Container keeps its offscreen, hidden data-node wrapper mounted for measurement. A custom dropIntent that expects rects to contain just the shown tab receives the hidden tab too. Its edge or midpoint scan can count that extra pane or choose its ID despite the documented drawn-child contract.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: child geometry harvest includes measurement-only wrappers
- confidence: sure

## An insert-only custom stack resolver prevents an enclosing split
- where: src/react/dnd/useDropIntentTarget.ts:155 (useDropIntentTarget)
- scenario: Give a child stack a dropIntent that always returns insert to customize tab insertion, and enable splitOnDrop on its enclosing Container. Hover the stack's shown pane where the parent would split it. The target treats the mere presence of the child's resolver as enabling splits, so the engine never asks the parent and inserts into the stack instead.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: design
- cause: split capability inferred from resolver presence instead of its answer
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
<!-- done: 13 findings, files read: 12 -->
