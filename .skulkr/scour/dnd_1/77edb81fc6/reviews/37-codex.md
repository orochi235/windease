## Edge scrolling keeps requesting frames at an unreachable snap position
- where: src/dnd/DragController.ts:220 (scrollAxis)
- scenario: A horizontal drop scroller uses mandatory CSS scroll snap and is already at its last snap point. Trailing content or padding leaves geometric scroll range beyond that point. While the pointer rests on the right edge, scrollTo snaps each request back to the same offset, including requests clamped to the geometric end. The remaining-range test still returns true, so DragEngine keeps scheduling frames and recomputing hover indefinitely while the pointer is stationary. Once the accumulated step has reached the scroll limit without movement, the axis should stop reporting progress.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: geometric scroll range used as proof of reachable travel
- confidence: sure

## Unregistering a shadow-root target leaves its scroll listener active
- where: src/dnd/DragController.ts:665 (bindWindowScroll)
- scenario: During a drag, a portaled target in a connected shadow root unregisters as the host switches panels. Its root stays in the drag's listener set until the whole drag ends, even if no registered target or scroller uses that root. Scrolling that root continues to schedule DnD work. If the host disconnects the root, the controller also retains the detached tree unless another previously unwatched shadow root is discovered or the drag ends. Target teardown should release roots that no remaining registration uses.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: root listeners are scoped to the drag without tracking registration ownership
- confidence: sure

## Pointer capture can drop onto a target beyond the browser viewport
- where: src/dnd/DragController.ts:128 (targetBounds)
- scenario: A target extends below the viewport in a page taller than the window. The user is dragging with pointer capture and releases just below the window while the pointer remains inside the target's offscreen bounding rectangle. The controller forwards the release coordinates and the engine accepts the target even though the user released outside its visible surface. The viewport should limit the region that can receive a drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: hit bounds are never intersected with the document viewport
- confidence: sure

## Tear sizing ignores the collapse policy's active drag
- where: src/dnd/DragEngine/commit/tear.ts:131 (tearSizeReader)
- scenario: Use the empty-container tab and collapse-aware stack layout from DragEngine.tear.test.ts with a collapsePolicy that returns 68 pixels when drag.ids includes that tab and 20 pixels otherwise. The host's stack layout gets the active drag and draws the 68-pixel body. The engine lays out the same tab for tearing without passing drag, measures a 20-pixel body, and writes that width to the floated panel. The tear should use the active stack body extent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: collapse query omits the in-flight drag
- confidence: sure

## Prospective collapse reads the arriving pane’s old placement
- where: src/dnd/DragEngine/accept/prospective.ts:68 (prospectiveItems)
- scenario: A destination has an empty palette whose collapsePolicy checks whether the incoming pane claims a nearby grid cell via getNode(source).membership.placement.cell. Offer a cross-parent cell drop into that cell. The projected records give the pane its new parent but keep its old cell or lack of a cell. The policy reports the palette's old extent, even though the same acceptPolicy call sees the new cell in the items list. A policy checking available room can reject a drop that fits or accept one that will crowd the palette.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: projected node records are built before applying placement changes
- confidence: sure

## A wrapper ID callback can leave split docking on an obsolete plan
- where: src/dnd/DragEngine/commit/drop.ts:100 (commitDrop)
- scenario: Split a floating pane onto a target configured to wrap the arrival in a stack. The host's makeStackId callback enables tear: 'float' on that wrapper before returning the ID. dropSplit deliberately asks the callback before live admission, so admission and the stack being created see the new config. The docking strategy was already computed from the old config, so the pane enters the tear-enabled stack without the cleanup that admission projected, including restoring its pre-float preferred size.
- evidence: read
- severity: low
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: docking strategy captured before the last host callback
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 6 findings, files read: 8 -->
