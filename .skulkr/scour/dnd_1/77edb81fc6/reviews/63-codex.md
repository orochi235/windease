## Every hover sample misses the drop trial cache
- where: src/dnd/DragEngine/accept/trial.ts:127 (trialFor)
- scenario: Keep dragging within the same insertion slot with unchanged measurements and store state. Each call creates a new measurement wrapper, and reuseOrRun includes that wrapper's identity in its key. Every sample reruns the speculative move and admission checks, and a preview of the same slot runs them again instead of sharing the outcome.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/trial.ts, src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: per-call closure in cache key
- confidence: sure

## A bounds-only registration overrides the mounted stack's tear size
- where: src/dnd/DragEngine/commit/tear.ts:101 (tearSizeReader)
- scenario: Mount a stack with a ContainerHost at a 200×300 layout viewport, then register its outer frame as a headless drop target with bounds only. If that frame measures 200×340, tearing a tab reruns the stack layout with the frame's extent and floats a body 40 pixels taller than the host draws. Without the registration, the same drag takes the mounted body's dimensions.
- evidence: read
- severity: medium
- size: line
- cause: host placement fallback gated on registration existence
- confidence: sure

## Switching the source's page during a drag still allows the drop
- where: src/dnd/DragEngine/accept/site.ts:50 (sourceFree)
- scenario: Begin dragging a pane from the current page of an assigned pager, switch the pager to another page through a host command, then release over another visible container. The pane is now unplaced, but sourceFree takes the lifecycle-only branch of dropBranchVisible and still admits the move. The source check should honor the page that now shows while continuing to allow drags from visible tab handles.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts, src/dnd/DragEngine/branch.ts
- size: function
- cause: source visibility checks only lifecycle
- confidence: likely

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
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
<!-- done: 3 findings, files read: 14 -->
