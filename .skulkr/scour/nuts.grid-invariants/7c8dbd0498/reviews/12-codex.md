## runScenario accepts state from an incompatible strategy and passes it to layout
- where: src/nuts/invariants.ts:32 (runScenario)
- scenario: A custom grid strategy declares state `{ selectedIds: string[] }`, seeds it in `initialState`, and reads `state.selectedIds.length` in `layout`. A caller reusing a preset scenario can pass its saved state, or directly pass `state: null`, and the call typechecks. The runner skips the strategy's initializer, casts the supplied value, and the strategy throws. The runner's input type should require explicitly supplied state to match the strategy, so callers adapting a fixture can omit incompatible saved state and let the initializer run.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts, src/nuts/index.test.ts, README.md
- size: design
- cause: untyped scenario state is cast to the strategy state type
- confidence: sure

## Files read
src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 1 findings, files read: 2 -->
