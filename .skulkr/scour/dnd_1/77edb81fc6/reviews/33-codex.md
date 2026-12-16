## Overflow clipping rejects the painted edge of a drop target
- where: src/dnd/DragController.ts:153 (targetBounds)
- scenario: A registered pane extends past an ancestor with `overflow: clip; overflow-clip-margin: 12px`. The browser paints the pane into the 12px margin. A pointer on that visible part misses the pane because the controller clips its hit box to the client viewport.
- evidence: read
- severity: low
- size: function
- cause: overflow clip uses the scrollport for every overflow mode
- confidence: sure

## Cross-container acceptance can run a full floating layout on pointermove
- where: src/dnd/DragEngine/accept/prospective.ts:161 (projectedWrapItems)
- scenario: A mounted custom desktop strategy provides a float hook with placement keys, `place` and `release`, and leaves window sizes to layout. A drop policy on the desktop asks for the prospective items when a window is split. When a resize changes the viewport during the drag, the wrapper-size cache misses and `floatWrapProjection` calls the desktop's full layout synchronously in hover admission. A strategy that sorts or packs its windows makes that sample exceed linear work.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: prospective wrapper size measured by layout on demand
- confidence: sure

## A release can commit a stale seam after a newer offer on the same target
- where: src/dnd/DragEngine/engine.ts:458 (commitDrop)
- scenario: A headless engine releases an insert at seam 0. A synchronous `transaction.begin` listener feeds a new pointer sample at seam 2 in the same destination. The default scheduler immediately arms and publishes seam 2. The commit's liveness check still passes because the gesture and target registration are the same, and the original seam 0 commits. An offer superseded during release should no longer commit, just as it would if the listener offered a different target.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: commit liveness tracks registration identity without offer identity
- confidence: sure

## Creating a tear-enabled stack can carry floating metadata into its new tab
- where: src/dnd/DragEngine/commit/drop.ts:81 (commitDrop)
- scenario: The source starts tiled and is dropped onto another pane to create a stack with `tear: 'float'`. A synchronous `stackDrop` begin listener floats the source in a desktop before the stack operation writes. Admission recomputes the docking strategy and presents cleaned placement to policies, but `dropStack` closes over the earlier undefined strategy. The newly stacked child retains the desktop's placement or size record, and the desktop's float state is left behind. Starting the same release with the source already floating uses docking cleanup.
- evidence: read
- severity: low
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: new-stack docking strategy captured before admission
- confidence: likely

## Removing the newest order control silently disables an older live control
- where: src/dnd/DragEngine/engine.ts:169 (registerOrderControl)
- scenario: A headless host registers its order callback, then attaches a temporary overlapping host for the same parent and registers that callback. After the temporary host disposes, the original callback's registration is still live. The next drag writes to the store, so a controlled render can undo the drag. The original host should receive the order until its own disposer runs.
- evidence: read
- severity: medium
- size: function
- cause: a single map entry discards the preceding registration
- confidence: sure

## Scrolling a shadow viewport leaves a slotted target's hover stale
- where: src/dnd/DragController.ts:606 (bindWindowScroll)
- scenario: A light-DOM drop target is assigned to a slot inside a shadow root's scrollable viewport. The host registers the target without the optional edge-scroll element and scrolls with a trackpad while the dragged pointer stays still. The scroll inside the shadow root never reaches the window listener and the target's own root is the document, so the controller misses the geometry refresh. The hover and rejection styling stay on the old offer until another sample or release.
- evidence: read
- severity: medium
- size: function
- cause: shadow listener discovery follows DOM roots and ignores slot assignment
- confidence: sure

## A vertical writing mode can stall fractional edge scrolling
- where: src/dnd/DragController.ts:190 (scrollAxis)
- scenario: A `writing-mode: vertical-rl` scroller at its rightmost edge has `scrollLeft === 0` and room to scroll left into negative positions. Hold a drag just inside the left edge's scroll ramp where its first negative step rounds to zero. The fallback treats 0 as the lower bound because the scroller is LTR and has no reversed flex row, so it drops the fractional step and stops scheduling frames. The step should accumulate until the scroller moves.
- evidence: read
- severity: low
- size: function
- cause: scroll range sign ignores writing mode
- confidence: likely

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 7 findings, files read: 8 -->
