## Pointer trials miss the cache on every sample
- where: src/dnd/DragEngine/accept/trial.ts:127 (trialFor)
- scenario: Move the pointer repeatedly within the same insertion slot without changing the store or measurements. Each trialFor call creates a new naturalSizeOf closure. DropTrials includes that closure's object identity in its key, so each sample reruns the full trial and its policies. The preview lookup also misses the trial from the same sample. The same plan and inputs should reuse the trial.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: per-call measurement wrapper used as a cache identity
- confidence: sure

## A drop-target registration can change the size of a torn tab
- where: src/dnd/DragEngine/commit/tear.ts:101 (tearSizeReader)
- scenario: Mount a stack layout host with measured body placements, and register that stack as a drop target supplying bounds and an accept policy but no drawnPlacements callback. The same stack without the drop registration uses its mounted body size. With the registration, the reader skips the mounted placements and recomputes from the drop frame instead. A drop surface covering only the tab band, for example, can yield a tiny or empty body and float the tab at its natural or default size. Registering a hit region should preserve the mounted body size unless the registration supplies its own placements.
- evidence: read
- severity: medium
- size: line
- cause: registration presence suppresses the mounted placement fallback
- confidence: sure

## An ancestor policy can override the nested destination's strategy
- where: src/dnd/DragEngine/accept/check.ts:275 (admitsTarget)
- scenario: Register an ancestor target with an accept policy that returns true, and have its resolver request a split onto a child of a nested container. Give the nested container no accept policy and a strategy that rejects the resulting items. The ancestor's true bypasses the nested strategy, so the drop commits despite the destination's refusal. The ancestor is an additional admission check on its own item list and options, while the destination strategy answers for the nested container.
- evidence: read
- severity: medium
- size: function
- cause: policy override crosses destination boundaries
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
