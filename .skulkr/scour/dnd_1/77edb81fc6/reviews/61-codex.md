## Tear sizing skips a mounted host's body sizes when the stack has a plain drop registration
- where: src/dnd/DragEngine/commit/tear.ts:101 (tearSizeReader)
- scenario: Mount a stack with a layout host and register the stack as a drop target with bounds alone. Tear a tab when the registration measures a different box from the layout host's viewport, for example a bordered or clipped stack. The registration's existence suppresses the mounted body's size lookup, so the tear recomputes from the registration's geometry or falls back to the tab's hints. The same mounted tab should float at its drawn size.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/tear.ts
- size: line
- cause: registration presence used as a substitute for available placements
- confidence: sure

## A rounded step that crosses a nearby scroll limit can stop short of the edge
- where: src/dnd/DragController.ts:220 (scrollAxis)
- scenario: Use a zoomed scrolling pane whose measured client and scroll extents are rounded to integers while its scroll offset is fractional. At an edge, a small autoscroll increment can cross the computed limit while rounding back to the current offset and leaving actual scroll travel. The pending test drops the increment and stops scheduling frames there. A step should be discarded when the scroll limit is reached or verified unreachable.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: rounded extent used as an exact travel limit
- confidence: likely

## A split can discard a floating slot when its strategy is supplied through the headless drag lookup
- where: src/dnd/DragEngine/commit/apply.ts:135 (write)
- scenario: In a headless engine, register an aliased composite floating strategy via getStrategy, with a floating incumbent positioned by that strategy, then split onto the incumbent before a layout host has registered that strategy with the store. Admission can resolve the alias, but the split reaches store slot capture without recording it. Slot capture cannot find the float hook to transfer the incumbent's position to the replacement. The stack branch already supplies the strategy to the store for its analogous operation.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts, src/dnd/DragEngine/tree.ts
- size: function
- cause: split omits the drag strategy when handing off to store wrapping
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
