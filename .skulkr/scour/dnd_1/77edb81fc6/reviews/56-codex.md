## A split can omit its required source wrapper after release readiness changes the destination
- where: src/dnd/DragEngine/commit/plan.ts:137 (planDrop)
- scenario: Split onto a container with wrapping initially disabled. A headless target's intent resolver enables `drop.wrap` when called again by the release readiness check and returns the same split intent. Readiness accepts the unchanged intent, and `dropSplit` never checks the live wrap configuration when the plan carries no wrapper ID. The source lands directly in the strip despite the destination now requiring a wrapper.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/drop.ts, src/dnd/structuralDrop.ts
- size: function
- cause: readiness revalidates the intent without revalidating the wrapper plan
- confidence: sure

## A new drag started from a shadow removal observer loses its scroll listeners
- where: src/dnd/DragController.ts:342 (constructor state subscriber)
- scenario: Register a shadow-root scroll observer with `watchDragShadows`. When it receives `present: false` during cancellation, start another drag on a still-mounted pane. The old drag has cleared engine state and its pointer session, so the second drag begins. Its state subscriber sees the old `unbindScroll` still set and skips binding. When the observer returns, the old teardown also clears the new drag's pointer ID, type, source and window. Scrolling no longer refreshes that drag's hover, and its controller metadata disappears during the session.
- evidence: read
- severity: low
- size: function
- cause: teardown publishes callbacks before releasing ownership of the old session
- confidence: sure

## Release can move a replacement node that never started the drag
- where: src/dnd/DragEngine/engine.ts:632 (commitDrop)
- scenario: Start dragging a pane registered under ID A. During the final in-transaction hit-test, a headless target's bounds callback synchronously unregisters A and registers and shows a replacement pane under A before returning the same bounds. The original lifecycle identity was checked before this callback. The release guards check the gesture and target, and readiness checks the new pane by ID. The unregistration listener runs only after the drop commits, so the replacement can be moved by a gesture that belonged to the old pane.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: release liveness drops the source identity after entering commit
- confidence: sure

## A tear commits stale coordinates if the frame moves during release validation
- where: src/dnd/DragEngine/commit/drop.ts:28 (commitDrop)
- scenario: Tear a tab into a scrollable floating ancestor. Its headless bounds callback synchronizes the scroll offset when release checks that the pointer is still over the ancestor. The point remains inside and the resolver still returns a tear. The plan already converted that point through the earlier frame and content offset, so floatNode sets the pane down at the old content coordinate. Release should convert through the frame it actually admits.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/commit/tear.ts
- size: function
- cause: tear geometry is captured before final hit-testing and excluded from candidate equality
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 4 findings, files read: 13 -->
