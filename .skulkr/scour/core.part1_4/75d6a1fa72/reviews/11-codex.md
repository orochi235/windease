## Registry accepts an unseeded strategy whose reducer requires state
- where: src/layout-types.ts:189 (StrategyRegistryEntry)
- scenario: Register an object with a `layout` function that draws a gutter from the viewport and a `reduce(state: { width: number }, event: LayoutEvent)` method that adds the drag delta to `state.width`. The unseeded registry branch accepts the object because `layout` accepts undefined state and the reducer signature is bivariant. The first gutter drag receives undefined in the reducer and throws. Registration should require a seed when the reducer requires one.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: registration checks only layout for unseeded state
- confidence: sure

## Files read
src/layout-types.ts
src/lock.ts
src/machines/focus.ts
src/machines/lifecycle.ts
src/machines/transit.ts

<!-- done: 1 findings, files read: 5 -->
