## The drag chip can clip against a classic viewport scrollbar
- where: src/react/dnd/defaultDragOverlay.tsx:23 (centerWithin)
- scenario: Drag a pane with a long title to the right edge of a page with a classic 15px vertical scrollbar. On a page whose scrollbar appears through normal overflow, 100vw includes the scrollbar width. The chip clamps to 8px from that larger edge and can extend 7px past the visible content edge. It should fit with its 8px margin inside the visible viewport.
- evidence: read
- severity: low
- fix: src/react/dnd/DragProvider.tsx
- size: function
- cause: viewport units include the scrollbar gutter
- confidence: sure

## A pending hold can start dragging a pane behind a newly opened modal
- where: src/react/dnd/pointerDrag.ts:86 (gripShows)
- scenario: Hold a finger on a background pane's touchScroll="hold" handle while an application dialog opens asynchronously before the hold delay elapses. showModal() makes the background inert without adding an inert attribute or changing the grip's CSS visibility. The pending timer still passes the path and visibility checks and starts a drag from the blocked background. An undecided press should lose its claim when its grip becomes inert.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: visibility checks omit native modal inertness
- confidence: likely

## A long drag retains detached shadow trees from removed targets
- where: src/react/dnd/overlayMount.ts:88 (useOverlayMount)
- scenario: Drag through a virtualized list whose drop rows register elements inside shadow roots, and keep scrolling with the pointer down. Each row that unmounts unregisters its target and leaves the actively watched set, but its root stays strongly referenced by seen until the entire drag ends. The retained shadow trees grow with the number of rows visited instead of staying bounded by the mounted rows. Detached roots can be released once their targets go away.
- evidence: read
- severity: low
- fix:
- size: function
- cause: historical shadow roots are never pruned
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
