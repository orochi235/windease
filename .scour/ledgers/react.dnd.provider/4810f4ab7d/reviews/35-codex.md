## A pending press can start dragging a pane behind a newly opened modal
- where: src/react/dnd/pointerDrag.ts:86 (gripShows)
- scenario: Press a visible handle below the travel threshold, then let an application timer or a native pointerdown handler open a modal dialog before the next move. The underlying grip is now implicitly inert. A move or release delivered to the modal still starts the underlying pane's drag because the saved path and node still match and the visibility helper only checks explicit inert attributes. The pending press should be refused once the modal makes its grip ineligible.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: function
- cause: implicit modal inertness is missing from grip eligibility
- confidence: sure

## A descendant layout effect can commit a drop with the previous creation config
- where: src/react/dnd/DragProvider.tsx:97 (DragProvider)
- scenario: While dragging onto a split target, update the provider's splitConfig from a gap of 4 to a gap of 20 and have a descendant call the controller's imperative drop method from a layout effect in that commit. React runs the descendant's effect first. The controller still holds gap 4, so the created split uses the previous prop despite the descendant acting on the committed update. The same ordering applies to stackConfig.
- evidence: read
- severity: low
- size: design
- cause: creation defaults reach the shared controller after descendant layout effects
- confidence: sure

## A classic vertical scrollbar clips the drag chip at the right edge
- where: src/react/dnd/defaultDragOverlay.tsx:71 (defaultDragOverlay)
- scenario: On a scrollable desktop page with a classic 17px vertical scrollbar, move a dragged pane close to the right edge of the content viewport. The chip's horizontal clamp allows its right edge to reach 8px from the full 100vw width, which includes the scrollbar gutter under normal root overflow. Up to 9px of the chip goes behind the scrollbar despite the promised 8px visible margin.
- evidence: read
- severity: low
- size: function
- cause: viewport units include the classic scrollbar gutter
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 3 findings, files read: 8 -->
