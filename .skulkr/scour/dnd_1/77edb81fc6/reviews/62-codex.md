## Every hover trial misses the cache because its measurement callback has a new identity
- where: src/dnd/DragEngine/accept/trial.ts:127 (trialFor)
- scenario: Keep the pointer within one insertion slot while dragging into a populated container. Each sample allocates a new naturalSizeOf closure, which reuseOrRun adds to its identity key, so the same plan runs again even with unchanged store and measurements. Reading the preview outcome also repeats the trial instead of sharing the hover result. This repeats store mutations, rollback, and admission hooks that the cache is meant to run once per unchanged plan.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/outcomes.ts
- size: function
- cause: per-call function identity in cache key
- confidence: sure

## A bounds-only target registration hides the source stack's measured tab sizes
- where: src/dnd/DragEngine/commit/tear.ts:101 (tearSizeReader)
- scenario: A mounted stack has a layout host that publishes drawn tab sizes. Register the stack as a drop target on its tab strip with useDropTarget, without drawnPlacements. A tear now skips the host's drawn placements solely because the registration exists and falls back to laying out the stack at the strip's extent. The pane can float at the wrong size even though its actual body size is available.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: registration presence suppresses measurement fallback
- confidence: sure

## A lookup supplied only for admission can determine the size of a torn tab
- where: src/dnd/DragEngine/commit/tear.ts:95 (tearSizeReader)
- scenario: A headless DragEngine uses the built-in stack with tear enabled and supplies a strategy lookup for stack admission, with no stack arrangement on the supplied strategy. The engine recognizes the built-in stack for tearing, but when its registration provides bounds alone the size reader runs the admission strategy's layout. If it yields no tab placements or different extents, the tear loses the built-in stack's body size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: admission strategy used for drawing
- confidence: sure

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
