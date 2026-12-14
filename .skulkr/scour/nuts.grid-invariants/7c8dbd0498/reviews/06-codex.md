The brief lists `src/nuts/grid-scenarios.ts`, which is absent at the frozen commit. Commit `34e40666` split it into a directory. Findings are scoped to the two listed paths present in the tree.

## runScenario can pass incompatible saved state to a strategy
- where: src/nuts/invariants.ts:24 (runScenario)
- scenario: Define a typed preset with a numeric saved page state, flatten it with the exported presetScenario, and pass it to runScenario with floatingStrategy() and a floating child. The call typechecks because the scenario state is unknown. The helper skips the strategy's initializer and passes the number through as floating state. When the strategy reads state.at[item.id], it throws. A strategy-specific state override must match the strategy, and a preset's retained state needs an explicit compatibility check or selection when replayed against a different strategy.
- evidence: read
- severity: medium
- fix: src/nuts/preset.ts
- size: design
- cause: untyped fixture state asserted as strategy state
- confidence: sure

## runScenario drops typed affordance metadata from its result
- where: src/nuts/invariants.ts:22 (runScenario)
- scenario: A caller passes a LayoutStrategy with affordance metadata typed as { axis: 'x' | 'y' } and then asserts on result.affordances[0]?.meta?.axis. The property is typed on the result of strategy.layout, but the identical result returned by runScenario has unknown metadata, so the assertion fails to typecheck unless the caller adds a cast.
- evidence: read
- severity: low
- fix: src/nuts/invariants.ts
- size: line
- cause: metadata generic omitted from the wrapper signature
- confidence: sure

## Flat strip scenarios lose the controls that reveal hidden panes
- where: src/nuts/invariants.ts:31 (runScenario)
- scenario: Build a strip preset with `overshoot: 'hide'` and one child marked `hidden: true`. The container adapter supplies the hidden child's id and slot to the strip strategy, which returns a reveal handle. Running the same preset via `runScenario(stripStrategy, presetScenario(preset))` yields no reveal handle. The flat scenario has no way to carry the hidden-child input to layout.
- evidence: read
- severity: low
- fix: src/nuts/preset.ts
- size: design
- cause: hidden-child layout input omitted from the scenario
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

<!-- done: 3 findings, files read: 2 -->
