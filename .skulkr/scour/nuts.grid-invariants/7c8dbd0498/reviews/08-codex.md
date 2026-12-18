## runScenario accepts state that the strategy cannot lay out
- where: src/nuts/invariants.ts:32 (runScenario)
- scenario: A caller following the README's custom-strategy example supplies a scenario saved for a page layout, with state `{ page: 0, inner: undefined }`, to `floatingStrategy(gridStrategy)` and includes an item with `placement.floating: true` and `hints.preferredSize: { w: 160, h: 100 }`. The call typechecks, skips initialization, and throws at `Object.hasOwn` when the floating strategy reads its missing `at` map. The runner's input type should reject a state incompatible with the supplied strategy.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scenario state is typed as unknown and cast to the strategy state
- confidence: sure

## runScenario calls strategies with undefined when required state has no initializer
- where: src/nuts/invariants.ts:35 (runScenario)
- scenario: A consumer implements the README's custom strategy as `LayoutStrategy<{ columns: number[] }>` with a layout that reads `state.columns.length`. The strategy normally receives state supplied by its host, so it uses the optional-initializer API and omits `initialState`. Calling `runScenario(myStrategy, presetScenario(preset))` with a stateless preset such as Launchpad typechecks, then throws when layout reads `columns` from `undefined`. For a strategy that requires state and cannot initialize it, the runner should require explicit state.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: optional scenario state and optional strategy initializer leave no source for required state
- confidence: sure

At the frozen commit, `src/nuts/grid-scenarios.ts` has been split into the `src/nuts/grid-scenarios/` directory. The replacement modules consulted for context are outside the listed finding scope.

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 2 findings, files read: 2 -->
