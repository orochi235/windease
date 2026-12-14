## runScenario accepts state that the selected strategy cannot consume
- where: src/nuts/invariants.ts:22 (runScenario)
- scenario: A caller runs a one-item fixture with `floatingStrategy()` and `state: { page: 0 }` carried from a pagination fixture. The call typechecks because `Scenario.state` is `unknown`. The runner skips initialization for the supplied state and casts it to the floating strategy's state type. When the item reaches placement, `floatingStrategy` reads `state.at[item.id]` and throws. The runner's typed API should require supplied state to match the selected strategy and require either explicit state or an initializer for a strategy that needs state.
- evidence: read
- severity: medium
- size: design
- cause: scenario state cast without a strategy-specific type constraint
- confidence: sure

## Files read

src/nuts/index.ts
src/nuts/invariants.ts

`src/nuts/grid-scenarios.ts` is absent from frozen commit `9cfd2f471efbe922997d4cea7fb63e31c0eb9b69`, which has a `src/nuts/grid-scenarios/` directory instead.

<!-- done: 1 findings, files read: 2 -->
