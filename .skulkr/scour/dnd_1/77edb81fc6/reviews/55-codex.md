## Final hit testing can invalidate a drop plan without invalidating the release
- where: src/dnd/DragEngine/commit/drop.ts:28 (commitDrop)
- scenario: A headless host supplies a live insertion seam of 1. During the final hit test, its bounds callback refreshes the destination children, changing which child sits at that seam. The candidate still reports 1, so the release passes, but the plan translates 1 against the old child order and applies that stale store index. Translate the seam against the order that passes readiness.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: plan built before final geometry callbacks
- confidence: sure

## Collapse admission loses answers when one trial consults more than 32 targets
- where: src/dnd/DragEngine/accept/verdicts.ts:54 (AcceptVerdicts.answer)
- scenario: A workspace's collapse policy asks whether each of 33 empty trays would accept the dragged pane. All 33 admit it when tried separately. Settling a destination trial that lays out all trays fills the answers, immediately evicts the first, and reruns the trial with that tray reported as refusing. The filled set then prevents another attempt for that tray. An admission policy requiring all trays to be open rejects the drop. Keep the answers needed by the current settlement until it finishes.
- evidence: read
- severity: medium
- size: design
- cause: shared eviction limit applies during settlement
- confidence: sure

## A replacement drag started by a shadow observer loses its scroll bindings
- where: src/dnd/DragController.ts:342 (DragController constructor)
- scenario: A controller with a registered target inside a shadow root has a shadow observer that starts a queued second drag when the first root is unpublished. The second drag begins during the first drag's teardown. Its bindWindowScroll sees the first drag's unbind callback and skips binding, then the old cleanup clears the new drag's pointer and document fields. Scrolling no longer refreshes the new hover. Retire the old drag's bindings and fields before notifying observers.
- evidence: read
- severity: low
- size: function
- cause: teardown calls observers before retiring session fields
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

<!-- done: 3 findings, files read: 13 -->
