## A drag from an unregistered view can use the size from a separate mirror
- where: src/dnd/DragController.ts:898 (preferSourceView)
- scenario: Render two views of the same stack in separate parts of the page, with different body sizes. The initiating view has a drag handle and a natural-size reader but does not register as a drop target. The mirror registers both. The mirror's target qualifies because it shares a DOM ancestor with the grip, and the mirror's reader then gets a better score than the reader containing the grip. A tear can float at the mirror's body size, and size-dependent admission can read the mirror's measurement instead of the initiating view's.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared-ancestor match outranks the initiating view
- confidence: sure

## Disposing one drag-state subscription also removes another subscription to the same callback
- where: src/dnd/DragEngine/engine.ts:221 (subscribe)
- scenario: Two integrations subscribe the same shared drag-state callback and keep their individual cleanup functions. When one integration unmounts and calls its cleanup, the other stops receiving hover and end notifications, because both registrations occupy the same Set entry.
- evidence: read
- severity: low
- fix:
- size: line
- cause: callback identity used as subscription identity
- confidence: sure

## A snapped inner scroller blocks edge scrolling in its parent
- where: src/dnd/DragController.ts:292 (scrollAxis)
- scenario: Drag near the shared lower edge of a nested scroller and its parent. The inner scroller uses mandatory scroll snapping and the browser leaves it at its current snap point for the requested small scroll step. Each unchanged offset is treated as subpixel rounding while the request is short of the entire remaining scroll range. The engine therefore skips the parent for every such frame. With thousands of pixels remaining, the parent can sit still for seconds even though the inner viewport has not moved.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: snapped offsets are treated as subpixel rounding
- confidence: likely

## A measurement callback can invalidate a drop site after its final checks
- where: src/dnd/DragEngine/commit/drop.ts:29 (commitDrop)
- scenario: A headless host supplies a natural-size reader that refreshes a pending visibility change on a live release. If it hides the destination during `acceptChecks`, the preceding plan has already checked visibility, and `live()` only checks the offer, registration, cursor and original source identity. With fixed registered bounds and an ordinary insert, `moveNode` can move the pane into the now-hidden destination. The drop should refuse a destination that closes before the move.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: pre-move measurements run after site validation
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 4 findings, files read: 15 -->
